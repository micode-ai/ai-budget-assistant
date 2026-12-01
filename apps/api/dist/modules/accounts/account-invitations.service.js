"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var AccountInvitationsService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.AccountInvitationsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../database/prisma.service");
const mail_service_1 = require("../mail/mail.service");
const notifications_service_1 = require("../notifications/notifications.service");
const notification_i18n_1 = require("../notifications/notification-i18n");
const accounts_service_1 = require("./accounts.service");
const crypto_1 = require("crypto");
let AccountInvitationsService = AccountInvitationsService_1 = class AccountInvitationsService {
    constructor(prisma, accountsService, mailService, notificationsService) {
        this.prisma = prisma;
        this.accountsService = accountsService;
        this.mailService = mailService;
        this.notificationsService = notificationsService;
        this.logger = new common_1.Logger(AccountInvitationsService_1.name);
    }
    async createInvitation(accountId, userId, dto) {
        await this.accountsService.validateAccess(accountId, userId, 'owner');
        const account = await this.prisma.account.findUnique({
            where: { id: accountId },
        });
        if (!account || account.type === 'personal') {
            throw new common_1.BadRequestException('Invitations can only be created for shared, business, or investment accounts');
        }
        if (dto.email) {
            const existingUser = await this.prisma.user.findUnique({
                where: { email: dto.email },
            });
            if (existingUser) {
                const existingMember = await this.prisma.accountMember.findUnique({
                    where: { accountId_userId: { accountId, userId: existingUser.id } },
                });
                if (existingMember) {
                    throw new common_1.ConflictException('This user is already a member of this account');
                }
            }
        }
        if (dto.invitedUserId) {
            const existingMember = await this.prisma.accountMember.findUnique({
                where: { accountId_userId: { accountId, userId: dto.invitedUserId } },
            });
            if (existingMember) {
                throw new common_1.ConflictException('This user is already a member of this account');
            }
        }
        const inviteCode = (0, crypto_1.randomBytes)(4).toString('hex');
        const expiresInDays = dto.expiresInDays || 7;
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + expiresInDays);
        const invitation = await this.prisma.accountInvitation.create({
            data: {
                accountId,
                invitedBy: userId,
                invitedEmail: dto.email,
                invitedUserId: dto.invitedUserId,
                inviteCode,
                role: dto.role || 'editor',
                expiresAt,
            },
        });
        if (dto.email) {
            const inviter = await this.prisma.user.findUnique({
                where: { id: userId },
                select: { name: true, email: true },
            });
            this.mailService
                .sendInvitationEmail({
                to: dto.email,
                inviterName: inviter?.name || inviter?.email || 'Someone',
                accountName: account.name,
                inviteCode,
                role: dto.role || 'editor',
                expiresAt,
            })
                .catch((err) => this.logger.error('Failed to send invitation email', err));
        }
        if (dto.invitedUserId) {
            const inviter = await this.prisma.user.findUnique({
                where: { id: userId },
                select: { name: true, email: true },
            });
            const inviterName = inviter?.name || inviter?.email || 'Someone';
            this.notificationsService
                .sendToUser(dto.invitedUserId, (lang) => (0, notification_i18n_1.accountInvitationTitle)(lang, { inviterName }), (lang) => (0, notification_i18n_1.accountInvitationBody)(lang, { accountName: account.name }), { accountId, invitationId: invitation.id }, 'account_invitation')
                .catch((err) => this.logger.error('Failed to send invitation push', err));
        }
        return invitation;
    }
    async getInvitations(accountId, userId) {
        await this.accountsService.validateAccess(accountId, userId, 'owner');
        return this.prisma.accountInvitation.findMany({
            where: { accountId, status: 'pending' },
            orderBy: { createdAt: 'desc' },
        });
    }
    async getMyInvitations(userId) {
        const me = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { email: true },
        });
        if (!me)
            return [];
        const invitations = await this.prisma.accountInvitation.findMany({
            where: {
                status: 'pending',
                OR: [{ invitedUserId: userId }, { invitedEmail: me.email }],
            },
            include: { account: { select: { name: true, type: true } } },
            orderBy: { createdAt: 'desc' },
        });
        if (invitations.length === 0)
            return [];
        const inviterIds = [...new Set(invitations.map((i) => i.invitedBy))];
        const inviters = await this.prisma.user.findMany({
            where: { id: { in: inviterIds } },
            select: { id: true, name: true },
        });
        const inviterNameById = new Map(inviters.map((u) => [u.id, u.name]));
        return invitations.map((i) => ({
            id: i.id,
            accountId: i.accountId,
            accountName: i.account.name,
            accountType: i.account.type,
            inviterName: inviterNameById.get(i.invitedBy) ?? 'Someone',
            role: i.role,
            createdAt: i.createdAt,
        }));
    }
    async cancelInvitation(accountId, invitationId, userId) {
        await this.accountsService.validateAccess(accountId, userId, 'owner');
        const invitation = await this.prisma.accountInvitation.findFirst({
            where: { id: invitationId, accountId, status: 'pending' },
        });
        if (!invitation) {
            throw new common_1.NotFoundException('Invitation not found');
        }
        return this.prisma.accountInvitation.update({
            where: { id: invitationId },
            data: { status: 'expired' },
        });
    }
    async acceptInvitation(userId, inviteCode) {
        const invitation = await this.prisma.accountInvitation.findUnique({
            where: { inviteCode },
            include: { account: true },
        });
        if (!invitation) {
            throw new common_1.NotFoundException('Invalid invite code');
        }
        if (invitation.status !== 'pending') {
            throw new common_1.BadRequestException('This invitation is no longer valid');
        }
        if (new Date() > invitation.expiresAt) {
            await this.prisma.accountInvitation.update({
                where: { id: invitation.id },
                data: { status: 'expired' },
            });
            throw new common_1.BadRequestException('This invitation has expired');
        }
        const existingMember = await this.prisma.accountMember.findUnique({
            where: { accountId_userId: { accountId: invitation.accountId, userId } },
        });
        if (existingMember) {
            throw new common_1.ConflictException('You are already a member of this account');
        }
        return this.prisma.$transaction(async (tx) => {
            const member = await tx.accountMember.create({
                data: {
                    accountId: invitation.accountId,
                    userId,
                    role: invitation.role,
                },
            });
            await tx.accountInvitation.update({
                where: { id: invitation.id },
                data: { status: 'accepted', acceptedBy: userId },
            });
            return {
                member,
                account: invitation.account,
            };
        });
    }
    async respondToInvitation(invitationId, userId, action) {
        const invitation = await this.prisma.accountInvitation.findUnique({
            where: { id: invitationId },
        });
        if (!invitation) {
            throw new common_1.NotFoundException('Invitation not found');
        }
        const me = await this.prisma.user.findUnique({
            where: { id: userId },
            select: { email: true },
        });
        const addressedToMe = invitation.invitedUserId === userId || (!!invitation.invitedEmail && invitation.invitedEmail === me?.email);
        if (!addressedToMe) {
            throw new common_1.ForbiddenException('This invitation is not addressed to you');
        }
        if (invitation.status !== 'pending') {
            throw new common_1.BadRequestException('This invitation is no longer valid');
        }
        if (new Date() > invitation.expiresAt) {
            await this.prisma.accountInvitation.update({
                where: { id: invitation.id },
                data: { status: 'expired' },
            });
            throw new common_1.BadRequestException('This invitation has expired');
        }
        if (action === 'decline') {
            return this.prisma.accountInvitation.update({
                where: { id: invitation.id },
                data: { status: 'declined' },
            });
        }
        const existingMember = await this.prisma.accountMember.findUnique({
            where: { accountId_userId: { accountId: invitation.accountId, userId } },
        });
        if (existingMember) {
            throw new common_1.ConflictException('You are already a member of this account');
        }
        return this.prisma.$transaction(async (tx) => {
            const member = await tx.accountMember.create({
                data: {
                    accountId: invitation.accountId,
                    userId,
                    role: invitation.role,
                },
            });
            await tx.accountInvitation.update({
                where: { id: invitation.id },
                data: { status: 'accepted', acceptedBy: userId },
            });
            const account = await tx.account.findUnique({ where: { id: invitation.accountId } });
            return { member, account };
        });
    }
    async declineInvitation(userId, inviteCode) {
        const invitation = await this.prisma.accountInvitation.findUnique({
            where: { inviteCode },
        });
        if (!invitation || invitation.status !== 'pending') {
            throw new common_1.NotFoundException('Invitation not found');
        }
        return this.prisma.accountInvitation.update({
            where: { id: invitation.id },
            data: { status: 'declined' },
        });
    }
};
exports.AccountInvitationsService = AccountInvitationsService;
exports.AccountInvitationsService = AccountInvitationsService = AccountInvitationsService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        accounts_service_1.AccountsService,
        mail_service_1.MailService,
        notifications_service_1.NotificationsService])
], AccountInvitationsService);
//# sourceMappingURL=account-invitations.service.js.map