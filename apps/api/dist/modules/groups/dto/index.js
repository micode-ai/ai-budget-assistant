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
Object.defineProperty(exports, "__esModule", { value: true });
exports.CreateGroupCashLinkDto = exports.SetGroupBudgetMirrorDto = exports.TransferGroupOwnerDto = exports.MergeGroupMemberDto = exports.LinkGuestDto = exports.GroupFxPreviewQueryDto = exports.GroupActivityQueryDto = exports.CreateGroupSettlementDto = exports.CloseGroupClaimsDto = exports.SetGroupClaimsDto = exports.GroupClaimEntryDto = exports.SetMyGroupClaimsDto = exports.UpdateGroupExpenseDto = exports.CreateGroupExpenseDto = exports.GroupExpenseItemInputDto = exports.GroupExpenseShareInputDto = exports.UpdateGroupMemberDto = exports.AddGroupMemberDto = exports.ArchiveGroupDto = exports.UpdateGroupDto = exports.JoinGroupDto = exports.CreateGroupDto = exports.SETTLE_METHODS = exports.SHARE_TYPES = void 0;
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
exports.SHARE_TYPES = ['equal', 'exact', 'percentage', 'shares'];
exports.SETTLE_METHODS = ['blik', 'revolut', 'paypal', 'cash', 'other'];
const trim = ({ value }) => (typeof value === 'string' ? value.trim() : value);
class CreateGroupDto {
}
exports.CreateGroupDto = CreateGroupDto;
__decorate([
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(1, 60),
    __metadata("design:type", String)
], CreateGroupDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(16),
    __metadata("design:type", String)
], CreateGroupDto.prototype, "emoji", void 0);
__decorate([
    (0, class_validator_1.Matches)(/^[A-Z]{3}$/),
    __metadata("design:type", String)
], CreateGroupDto.prototype, "currencyCode", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(1, 40),
    __metadata("design:type", String)
], CreateGroupDto.prototype, "myDisplayName", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(49),
    (0, class_transformer_1.Transform)(({ value }) => (Array.isArray(value) ? value.map((v) => (typeof v === 'string' ? v.trim() : v)) : value)),
    (0, class_validator_1.IsString)({ each: true }),
    (0, class_validator_1.Length)(1, 40, { each: true }),
    __metadata("design:type", Array)
], CreateGroupDto.prototype, "memberNames", void 0);
class JoinGroupDto {
}
exports.JoinGroupDto = JoinGroupDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(8, 128),
    __metadata("design:type", String)
], JoinGroupDto.prototype, "guestToken", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], JoinGroupDto.prototype, "memberId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(1, 40),
    __metadata("design:type", String)
], JoinGroupDto.prototype, "displayName", void 0);
class UpdateGroupDto {
}
exports.UpdateGroupDto = UpdateGroupDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(1, 60),
    __metadata("design:type", String)
], UpdateGroupDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(16),
    __metadata("design:type", Object)
], UpdateGroupDto.prototype, "emoji", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], UpdateGroupDto.prototype, "guestAccess", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Matches)(/^[A-Z]{3}$/),
    __metadata("design:type", String)
], UpdateGroupDto.prototype, "currencyCode", void 0);
class ArchiveGroupDto {
}
exports.ArchiveGroupDto = ArchiveGroupDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], ArchiveGroupDto.prototype, "force", void 0);
class AddGroupMemberDto {
}
exports.AddGroupMemberDto = AddGroupMemberDto;
__decorate([
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(1, 40),
    __metadata("design:type", String)
], AddGroupMemberDto.prototype, "displayName", void 0);
class UpdateGroupMemberDto {
}
exports.UpdateGroupMemberDto = UpdateGroupMemberDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(1, 40),
    __metadata("design:type", String)
], UpdateGroupMemberDto.prototype, "displayName", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(exports.SETTLE_METHODS),
    __metadata("design:type", Object)
], UpdateGroupMemberDto.prototype, "paymentMethod", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(64),
    __metadata("design:type", Object)
], UpdateGroupMemberDto.prototype, "paymentHandle", void 0);
class GroupExpenseShareInputDto {
}
exports.GroupExpenseShareInputDto = GroupExpenseShareInputDto;
__decorate([
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], GroupExpenseShareInputDto.prototype, "memberId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 4 }),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(1_000_000),
    __metadata("design:type", Number)
], GroupExpenseShareInputDto.prototype, "value", void 0);
class GroupExpenseItemInputDto {
}
exports.GroupExpenseItemInputDto = GroupExpenseItemInputDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], GroupExpenseItemInputDto.prototype, "id", void 0);
__decorate([
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(1, 120),
    __metadata("design:type", String)
], GroupExpenseItemInputDto.prototype, "name", void 0);
__decorate([
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 2 }),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(1_000_000),
    __metadata("design:type", Number)
], GroupExpenseItemInputDto.prototype, "totalPrice", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 2 }),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(1_000_000),
    __metadata("design:type", Number)
], GroupExpenseItemInputDto.prototype, "lineDiscount", void 0);
class CreateGroupExpenseDto {
}
exports.CreateGroupExpenseDto = CreateGroupExpenseDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(8, 64),
    (0, class_validator_1.Matches)(/^(?!bot:)/, { message: 'clientRequestId must not start with "bot:"' }),
    __metadata("design:type", String)
], CreateGroupExpenseDto.prototype, "clientRequestId", void 0);
__decorate([
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(1, 120),
    __metadata("design:type", String)
], CreateGroupExpenseDto.prototype, "description", void 0);
__decorate([
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 2 }),
    (0, class_validator_1.Min)(0.01),
    (0, class_validator_1.Max)(1_000_000),
    __metadata("design:type", Number)
], CreateGroupExpenseDto.prototype, "amount", void 0);
__decorate([
    (0, class_validator_1.Matches)(/^\d{4}-\d{2}-\d{2}$/),
    __metadata("design:type", String)
], CreateGroupExpenseDto.prototype, "date", void 0);
__decorate([
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], CreateGroupExpenseDto.prototype, "paidByMemberId", void 0);
__decorate([
    (0, class_validator_1.ValidateIf)((o) => o.items === undefined),
    (0, class_validator_1.IsIn)(exports.SHARE_TYPES),
    __metadata("design:type", Object)
], CreateGroupExpenseDto.prototype, "splitType", void 0);
__decorate([
    (0, class_validator_1.ValidateIf)((o) => o.items === undefined),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMinSize)(1),
    (0, class_validator_1.ArrayMaxSize)(20),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => GroupExpenseShareInputDto),
    __metadata("design:type", Array)
], CreateGroupExpenseDto.prototype, "shares", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMinSize)(1),
    (0, class_validator_1.ArrayMaxSize)(100),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => GroupExpenseItemInputDto),
    __metadata("design:type", Array)
], CreateGroupExpenseDto.prototype, "items", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 2 }),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(1_000_000),
    __metadata("design:type", Number)
], CreateGroupExpenseDto.prototype, "discountAmount", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Matches)(/^[A-Z]{3}$/),
    __metadata("design:type", String)
], CreateGroupExpenseDto.prototype, "currencyCode", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 8 }),
    (0, class_validator_1.IsPositive)(),
    (0, class_validator_1.Max)(1_000_000),
    __metadata("design:type", Number)
], CreateGroupExpenseDto.prototype, "fxRate", void 0);
class UpdateGroupExpenseDto {
}
exports.UpdateGroupExpenseDto = UpdateGroupExpenseDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(1, 120),
    __metadata("design:type", String)
], UpdateGroupExpenseDto.prototype, "description", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 2 }),
    (0, class_validator_1.Min)(0.01),
    (0, class_validator_1.Max)(1_000_000),
    __metadata("design:type", Number)
], UpdateGroupExpenseDto.prototype, "amount", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Matches)(/^\d{4}-\d{2}-\d{2}$/),
    __metadata("design:type", String)
], UpdateGroupExpenseDto.prototype, "date", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], UpdateGroupExpenseDto.prototype, "paidByMemberId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(exports.SHARE_TYPES),
    __metadata("design:type", Object)
], UpdateGroupExpenseDto.prototype, "splitType", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMinSize)(1),
    (0, class_validator_1.ArrayMaxSize)(20),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => GroupExpenseShareInputDto),
    __metadata("design:type", Array)
], UpdateGroupExpenseDto.prototype, "shares", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.Matches)(/^[A-Z]{3}$/),
    __metadata("design:type", String)
], UpdateGroupExpenseDto.prototype, "currencyCode", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 8 }),
    (0, class_validator_1.IsPositive)(),
    (0, class_validator_1.Max)(1_000_000),
    __metadata("design:type", Number)
], UpdateGroupExpenseDto.prototype, "fxRate", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMinSize)(1),
    (0, class_validator_1.ArrayMaxSize)(100),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => GroupExpenseItemInputDto),
    __metadata("design:type", Array)
], UpdateGroupExpenseDto.prototype, "items", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateIf)((_o, v) => v !== null),
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 2 }),
    (0, class_validator_1.Min)(0),
    (0, class_validator_1.Max)(1_000_000),
    __metadata("design:type", Object)
], UpdateGroupExpenseDto.prototype, "discountAmount", void 0);
class SetMyGroupClaimsDto {
}
exports.SetMyGroupClaimsDto = SetMyGroupClaimsDto;
__decorate([
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(100),
    (0, class_validator_1.IsUUID)('all', { each: true }),
    __metadata("design:type", Array)
], SetMyGroupClaimsDto.prototype, "itemIds", void 0);
class GroupClaimEntryDto {
}
exports.GroupClaimEntryDto = GroupClaimEntryDto;
__decorate([
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], GroupClaimEntryDto.prototype, "memberId", void 0);
__decorate([
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(100),
    (0, class_validator_1.IsUUID)('all', { each: true }),
    __metadata("design:type", Array)
], GroupClaimEntryDto.prototype, "itemIds", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsObject)(),
    __metadata("design:type", Object)
], GroupClaimEntryDto.prototype, "shareBp", void 0);
class SetGroupClaimsDto {
}
exports.SetGroupClaimsDto = SetGroupClaimsDto;
__decorate([
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMinSize)(1),
    (0, class_validator_1.ArrayMaxSize)(50),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => GroupClaimEntryDto),
    __metadata("design:type", Array)
], SetGroupClaimsDto.prototype, "claims", void 0);
class CloseGroupClaimsDto {
}
exports.CloseGroupClaimsDto = CloseGroupClaimsDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], CloseGroupClaimsDto.prototype, "reopen", void 0);
class CreateGroupSettlementDto {
}
exports.CreateGroupSettlementDto = CreateGroupSettlementDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Length)(8, 64),
    __metadata("design:type", String)
], CreateGroupSettlementDto.prototype, "clientRequestId", void 0);
__decorate([
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], CreateGroupSettlementDto.prototype, "fromMemberId", void 0);
__decorate([
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], CreateGroupSettlementDto.prototype, "toMemberId", void 0);
__decorate([
    (0, class_validator_1.IsNumber)({ maxDecimalPlaces: 2 }),
    (0, class_validator_1.Min)(0.01),
    (0, class_validator_1.Max)(1_000_000),
    __metadata("design:type", Number)
], CreateGroupSettlementDto.prototype, "amount", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(exports.SETTLE_METHODS),
    __metadata("design:type", Object)
], CreateGroupSettlementDto.prototype, "method", void 0);
__decorate([
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Number)
], CreateGroupSettlementDto.prototype, "ledgerVersion", void 0);
class GroupActivityQueryDto {
}
exports.GroupActivityQueryDto = GroupActivityQueryDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsISO8601)(),
    __metadata("design:type", String)
], GroupActivityQueryDto.prototype, "before", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    (0, class_validator_1.Min)(1),
    (0, class_validator_1.Max)(100),
    __metadata("design:type", Number)
], GroupActivityQueryDto.prototype, "limit", void 0);
class GroupFxPreviewQueryDto {
}
exports.GroupFxPreviewQueryDto = GroupFxPreviewQueryDto;
__decorate([
    (0, class_validator_1.Matches)(/^[A-Z]{3}$/),
    __metadata("design:type", String)
], GroupFxPreviewQueryDto.prototype, "currency", void 0);
class LinkGuestDto {
}
exports.LinkGuestDto = LinkGuestDto;
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(/^[a-f0-9]{32}$/),
    __metadata("design:type", String)
], LinkGuestDto.prototype, "code", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], LinkGuestDto.prototype, "merge", void 0);
class MergeGroupMemberDto {
}
exports.MergeGroupMemberDto = MergeGroupMemberDto;
__decorate([
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], MergeGroupMemberDto.prototype, "intoMemberId", void 0);
class TransferGroupOwnerDto {
}
exports.TransferGroupOwnerDto = TransferGroupOwnerDto;
__decorate([
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], TransferGroupOwnerDto.prototype, "memberId", void 0);
class SetGroupBudgetMirrorDto {
}
exports.SetGroupBudgetMirrorDto = SetGroupBudgetMirrorDto;
__decorate([
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], SetGroupBudgetMirrorDto.prototype, "accountId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.ValidateIf)((_o, v) => v !== null),
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", Object)
], SetGroupBudgetMirrorDto.prototype, "categoryId", void 0);
class CreateGroupCashLinkDto {
}
exports.CreateGroupCashLinkDto = CreateGroupCashLinkDto;
__decorate([
    (0, class_validator_1.IsIn)(['payer_expense', 'settlement_out', 'settlement_in']),
    __metadata("design:type", String)
], CreateGroupCashLinkDto.prototype, "kind", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], CreateGroupCashLinkDto.prototype, "groupExpenseId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], CreateGroupCashLinkDto.prototype, "settlementId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], CreateGroupCashLinkDto.prototype, "expenseId", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], CreateGroupCashLinkDto.prototype, "incomeId", void 0);
//# sourceMappingURL=index.js.map