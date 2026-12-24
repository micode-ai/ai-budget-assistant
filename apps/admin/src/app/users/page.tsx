"use client";

import { useState } from "react";
import Link from "next/link";
import { useUsers } from "@/hooks/use-users";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TierBadge } from "@/components/common/tier-badge";
import { StatusBadge } from "@/components/common/status-badge";
import { TableSkeleton } from "@/components/common/loading-skeleton";
import { formatDate, formatRelative } from "@/lib/utils";
import { Search, ChevronLeft, ChevronRight, ChevronUp, ChevronDown, ChevronsUpDown } from "lucide-react";
import type { SubscriptionTier } from "@/types";

type SortField = "name" | "email" | "createdAt" | "lastSyncAt";

function SortableHead({
  field,
  label,
  sortBy,
  order,
  onSort,
}: {
  field: SortField;
  label: string;
  sortBy: SortField;
  order: "asc" | "desc";
  onSort: (field: SortField) => void;
}) {
  return (
    <TableHead>
      <button
        type="button"
        onClick={() => onSort(field)}
        className="flex items-center gap-1 hover:text-foreground"
      >
        {label}
        {sortBy === field ? (
          order === "asc" ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )
        ) : (
          <ChevronsUpDown className="h-3.5 w-3.5 text-muted-foreground/50" />
        )}
      </button>
    </TableHead>
  );
}

export default function UsersPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [tier, setTier] = useState<string>("");
  const [billing, setBilling] = useState<string>("");
  const [isActive, setIsActive] = useState<string>("");
  // Opens on "most recently active first"; never-active users sort last (server-side).
  const [sortBy, setSortBy] = useState<SortField>("lastSyncAt");
  const [order, setOrder] = useState<"asc" | "desc">("desc");

  const { data, isLoading } = useUsers({
    page,
    search: debouncedSearch,
    tier: tier || undefined,
    billing: billing || undefined,
    isActive: isActive || undefined,
    sortBy,
    order,
  });

  const toggleSort = (field: SortField) => {
    if (sortBy === field) {
      setOrder((o) => (o === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(field);
      setOrder("asc");
    }
    setPage(1);
  };

  const sort = { sortBy, order, onSort: toggleSort };

  const handleSearch = (value: string) => {
    setSearch(value);
    const timeout = setTimeout(() => {
      setDebouncedSearch(value);
      setPage(1);
    }, 300);
    return () => clearTimeout(timeout);
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Users</h1>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by name or email..."
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={tier} onValueChange={(v) => { setTier(v === "all" ? "" : v); setPage(1); }}>
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="All tiers" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All tiers</SelectItem>
            <SelectItem value="free">Free</SelectItem>
            <SelectItem value="pro">Pro</SelectItem>
            <SelectItem value="business">Business</SelectItem>
          </SelectContent>
        </Select>
        <Select value={billing} onValueChange={(v) => { setBilling(v === "all" ? "" : v); setPage(1); }}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="All billing" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All billing</SelectItem>
            <SelectItem value="paying">Paying (Stripe)</SelectItem>
            <SelectItem value="comped">Comped (no payment)</SelectItem>
          </SelectContent>
        </Select>
        <Select value={isActive} onValueChange={(v) => { setIsActive(v === "all" ? "" : v); setPage(1); }}>
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="true">Active</SelectItem>
            <SelectItem value="false">Inactive</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Table */}
      {isLoading ? (
        <TableSkeleton />
      ) : (
        <>
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <SortableHead {...sort} field="name" label="Name" />
                  <SortableHead {...sort} field="email" label="Email" />
                  <TableHead>Tier</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>AI Requests</TableHead>
                  <TableHead>Expenses</TableHead>
                  <SortableHead {...sort} field="createdAt" label="Registered" />
                  {/* lastSyncAt is a last-*activity* stamp (any authenticated
                      request), not a login event — label it for what it is. */}
                  <SortableHead {...sort} field="lastSyncAt" label="Last Active" />
                  <TableHead>App</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data?.data.map((user) => (
                  <TableRow key={user.id} className="cursor-pointer hover:bg-muted/50">
                    <TableCell>
                      <Link href={`/users/${user.id}`} className="font-medium hover:underline">
                        {user.name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{user.email}</TableCell>
                    <TableCell>
                      <TierBadge
                        tier={(user.subscription?.tier ?? "free") as SubscriptionTier}
                        complimentary={user.isComplimentary}
                        cancelsAt={
                          user.subscription?.cancelAtPeriodEnd
                            ? (user.subscription.currentPeriodEnd ?? user.subscription.trialEnd ?? "")
                            : null
                        }
                      />
                    </TableCell>
                    <TableCell>
                      <StatusBadge active={user.isActive} />
                    </TableCell>
                    <TableCell>{user.subscription?.aiRequestsUsed ?? 0}</TableCell>
                    <TableCell>{user.expenseCount ?? 0}</TableCell>
                    <TableCell className="text-muted-foreground">{formatDate(user.createdAt)}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {user.lastSyncAt ? formatRelative(user.lastSyncAt) : "Never"}
                    </TableCell>
                    <TableCell className="text-muted-foreground whitespace-nowrap">
                      <AppVersionCell version={user.appVersion} platform={user.appPlatform} />
                    </TableCell>
                  </TableRow>
                ))}
                {data?.data.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={9} className="text-center text-muted-foreground py-8">
                      No users found
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          {data && data.totalPages > 1 && (
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">
                Showing {(page - 1) * 20 + 1}–{Math.min(page * 20, data.total)} of {data.total}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
                  disabled={page === data.totalPages}
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

const PLATFORM_LABELS: Record<string, string> = { android: "Android", ios: "iOS", web: "Web" };

/**
 * The build a user last ran (ABA-813). Recorded only by app versions that send
 * it, so "—" means "not reported yet", not "no app".
 */
function AppVersionCell({ version, platform }: { version?: string | null; platform?: string | null }) {
  if (!version) return <span title="Not reported yet — the user has not opened an app version that sends it">—</span>;
  return (
    <span>
      <span className="font-mono text-xs text-foreground">{version}</span>
      {platform && <span className="ml-1.5 text-xs">{PLATFORM_LABELS[platform] ?? platform}</span>}
    </span>
  );
}
