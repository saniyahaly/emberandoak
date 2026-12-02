"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  RefreshCw,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
  Ban,
  CheckCircle2,
  LogOut,
  AlertTriangle,
  X,
} from "lucide-react";

import { authClient } from "@/lib/auth-client";

type StaffUser = {
  id: string;
  name: string;
  email: string;
  role?: string | null;
  banned?: boolean | null;
};

type StaffAction = "suspend" | "reactivate" | "revoke";

type PendingAction = {
  kind: StaffAction;
  user: StaffUser;
};

const PAGE_SIZE = 100;

function getErrorMessage(
  error: { message?: string } | null | undefined,
  fallback: string
) {
  return error?.message || fallback;
}

export default function StaffManagementPage() {
  const { data: session } = authClient.useSession();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [success, setSuccess] = useState("");

  const [users, setUsers] = useState<StaffUser[]>([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [listError, setListError] = useState("");
  const [search, setSearch] = useState("");

  const [pendingAction, setPendingAction] =
    useState<PendingAction | null>(null);

  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");

  const loadUsers = useCallback(async () => {
    setLoadingUsers(true);
    setListError("");

    try {
      const result = await authClient.admin.listUsers({
        query: {
          limit: PAGE_SIZE,
          filterField: "role",
          filterValue: "waiter",
          offset: 0,
          sortBy: "createdAt",
          sortDirection: "desc",
        },
      });

      if (result.error) {
        setListError(
          getErrorMessage(
            result.error,
            "Unable to load staff accounts."
          )
        );
        return;
      }

      setUsers((result.data?.users ?? []) as StaffUser[]);
      setTotalUsers(result.data?.total ?? 0);
    } catch {
      setListError("Unable to connect to the staff directory.");
    } finally {
      setLoadingUsers(false);
    }
  }, []);

  // Initial loading is asynchronous. No synchronous state
  // updates are performed directly inside this effect.
  useEffect(() => {
    let active = true;

    async function fetchInitialUsers() {
      try {
        const result = await authClient.admin.listUsers({
          query: {
            limit: PAGE_SIZE,
            filterField: "role",
            filterValue: "waiter",
            offset: 0,
            sortBy: "createdAt",
            sortDirection: "desc",
          },
        });

        if (!active) return;

        if (result.error) {
          setListError(
            getErrorMessage(
              result.error,
              "Unable to load staff accounts."
            )
          );
          return;
        }

        setUsers((result.data?.users ?? []) as StaffUser[]);
        setTotalUsers(result.data?.total ?? 0);
      } catch {
        if (active) {
          setListError("Unable to load the staff directory.");
        }
      } finally {
        if (active) {
          setLoadingUsers(false);
        }
      }
    }

    void fetchInitialUsers();

    return () => {
      active = false;
    };
  }, []);

  const waiters = useMemo(
    () => users.filter((user) => user.role === "waiter"),
    [users]
  );

  const filteredWaiters = useMemo(() => {
    const query = search.trim().toLowerCase();

    return waiters.filter(
      (user) =>
        user.name.toLowerCase().includes(query) ||
        user.email.toLowerCase().includes(query)
    );
  }, [waiters, search]);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (creating) return;

    setCreateError("");
    setSuccess("");

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < 2) {
      setCreateError("Enter a valid staff member name.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setCreateError("Enter a valid email address.");
      return;
    }

    if (
      password.length < 12 ||
      password.length > 128 ||
      !/[A-Z]/.test(password) ||
      !/[a-z]/.test(password) ||
      !/[0-9]/.test(password) ||
      !/[^A-Za-z0-9]/.test(password)
    ) {
      setCreateError(
        "Password must be 12–128 characters and contain uppercase, lowercase, a number, and a special character."
      );
      return;
    }

    setCreating(true);

    try {
      const result = await authClient.admin.createUser({
        name: cleanName,
        email: cleanEmail,
        password,
        role: "waiter",
      });

      if (result.error) {
        setCreateError(
          getErrorMessage(
            result.error,
            "Unable to create waiter account."
          )
        );
        return;
      }

      if (!result.data?.user) {
        setCreateError("Account creation could not be confirmed.");
        return;
      }

      setSuccess(`Waiter account created for ${cleanName}.`);

      setName("");
      setEmail("");
      setPassword("");
      setShowPassword(false);

      await loadUsers();
    } catch {
      setCreateError("Account creation failed. Check server logs.");
    } finally {
      setCreating(false);
    }
  }

  function openAction(kind: StaffAction, user: StaffUser) {
    setActionError("");
    setActionSuccess("");

    if (user.role !== "waiter") {
      setActionError("Only waiter accounts can be managed here.");
      return;
    }

    if (!session?.user?.id) {
      setActionError("Your session could not be verified.");
      return;
    }

    if (user.id === session.user.id) {
      setActionError("You cannot manage your own account here.");
      return;
    }

    setPendingAction({ kind, user });
  }

  async function confirmAction() {
    if (!pendingAction || actionLoading) return;

    const { kind, user } = pendingAction;

    if (
      !session?.user?.id ||
      session.user.id === user.id ||
      user.role !== "waiter"
    ) {
      setActionError("This operation is not permitted.");
      setPendingAction(null);
      return;
    }

    setActionLoading(true);
    setActionError("");
    setActionSuccess("");

    try {
      if (kind === "suspend") {
        const result = await authClient.admin.banUser({
          userId: user.id,
          banReason: "Suspended by restaurant administrator",
        });

        if (result.error) {
          setActionError(
            getErrorMessage(result.error, "Suspension failed.")
          );
          return;
        }

        setActionSuccess(
          `${user.name} has been suspended. Existing sessions have been revoked.`
        );
      } else if (kind === "reactivate") {
        const result = await authClient.admin.unbanUser({
          userId: user.id,
        });

        if (result.error) {
          setActionError(
            getErrorMessage(result.error, "Reactivation failed.")
          );
          return;
        }

        setActionSuccess(
          `${user.name} has been reactivated. The waiter can sign in again.`
        );
      } else {
        const result = await authClient.admin.revokeUserSessions({
          userId: user.id,
        });

        if (result.error) {
          setActionError(
            getErrorMessage(result.error, "Session revocation failed.")
          );
          return;
        }

        setActionSuccess(
          `All active sessions for ${user.name} have been revoked.`
        );
      }

      setPendingAction(null);
      await loadUsers();
    } catch {
      setActionError(
        "The operation could not be completed. Check the server logs."
      );
    } finally {
      setActionLoading(false);
    }
  }

  const actionTitle =
    pendingAction?.kind === "suspend"
      ? "Suspend Waiter"
      : pendingAction?.kind === "reactivate"
        ? "Reactivate Waiter"
        : "Sign Out Waiter Sessions";

  const actionDescription =
    pendingAction?.kind === "suspend"
      ? "This will prevent the waiter from signing in and revoke existing sessions."
      : pendingAction?.kind === "reactivate"
        ? "This will restore the waiter's ability to sign in."
        : "This will revoke the waiter's active sessions. Their account will remain active, and they can sign in again.";

  return (
    <main id="content" tabIndex={-1} className="min-h-screen bg-cream px-5 py-10 text-forest">
      <div className="mx-auto max-w-5xl">
        <Link
          href="/admin"
          className="mb-8 inline-flex items-center gap-2 text-sm font-semibold text-stone-600 hover:text-forest"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Admin Dashboard
        </Link>

        <div className="mb-9">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#a8753b]">
            Restaurant Administration
          </p>

          <h1 className="mt-3 font-serif text-4xl font-semibold sm:text-5xl">
            Staff Management
          </h1>

          <p className="mt-3 text-stone-600">
            Create, review, and securely manage waiter accounts.
          </p>
        </div>

        {/* Create Staff Form */}
        <section className="rounded-sm border border-stone-200 bg-white p-6  sm:p-9">
          <div className="mb-7 flex items-center gap-3">
            <div className="rounded-sm bg-[#f3eadc] p-3">
              <UserPlus className="h-6 w-6 text-[#a8753b]" />
            </div>

            <div>
              <h2 className="text-xl font-semibold">
                Create Waiter Account
              </h2>
              <p className="mt-1 text-sm text-stone-500">
                Add a new member to your restaurant service team.
              </p>
            </div>
          </div>

          <form onSubmit={handleCreate} className="space-y-5">
            <div>
              <label
                htmlFor="staff-name"
                className="mb-2 block text-sm font-semibold"
              >
                Full Name
              </label>

              <input
                id="staff-name"
                required
                minLength={2}
                maxLength={100}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter staff member's name"
                disabled={creating}
                className="w-full rounded-sm border border-stone-200 px-4 py-3 outline-none focus:border-[#a8753b]"
              />
            </div>

            <div>
              <label
                htmlFor="staff-email"
                className="mb-2 block text-sm font-semibold"
              >
                Email Address
              </label>

              <input
                id="staff-email"
                type="email"
                autoComplete="off"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="staff@example.com"
                disabled={creating}
                className="w-full rounded-sm border border-stone-200 px-4 py-3 outline-none focus:border-[#a8753b]"
              />
            </div>

            <div>
              <label
                htmlFor="staff-password"
                className="mb-2 block text-sm font-semibold"
              >
                Temporary Password
              </label>

              <div className="relative">
                <input
                  id="staff-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  minLength={12}
                  maxLength={128}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a strong password"
                  disabled={creating}
                  className="w-full rounded-sm border border-stone-200 px-4 py-3 pr-12 outline-none focus:border-[#a8753b]"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={
                    showPassword ? "Hide password" : "Show password"
                  }
                  className="absolute right-4 top-3.5 text-stone-500"
                >
                  {showPassword ? (
                    <EyeOff className="h-5 w-5" />
                  ) : (
                    <Eye className="h-5 w-5" />
                  )}
                </button>
              </div>

              <p className="mt-2 text-xs text-stone-500">
                Use at least 12 characters, uppercase, lowercase,
                numbers, and a special character.
              </p>
            </div>

            <div className="rounded-sm border border-[#e6d8c4] bg-[#faf5ed] p-4">
              <div className="flex items-start gap-3">
                <ShieldCheck className="h-5 w-5 shrink-0 text-[#a8753b]" />

                <div>
                  <p className="text-sm font-semibold">
                    Assigned Role: Waiter
                  </p>
                  <p className="mt-1 text-sm text-stone-600">
                    This account receives restricted staff access,
                    without administrator privileges.
                  </p>
                </div>
              </div>
            </div>

            {createError && (
              <p
                role="alert"
                className="rounded-sm bg-red-50 p-4 text-sm text-red-700"
              >
                {createError}
              </p>
            )}

            {success && (
              <p
                role="status"
                className="rounded-sm bg-green-50 p-4 text-sm text-green-800"
              >
                {success}
              </p>
            )}

            <button
              type="submit"
              disabled={creating}
              className="flex w-full items-center justify-center gap-2 rounded-sm bg-[#172720] px-5 py-4 font-semibold text-white hover:bg-[#294438] disabled:opacity-50"
            >
              <UserPlus className="h-5 w-5" />
              {creating
                ? "Creating Account..."
                : "Create Waiter Account"}
            </button>
          </form>
        </section>

        {/* Staff Directory */}
        <section className="mt-10 rounded-sm border border-stone-200 bg-white p-6  sm:p-9">
          <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-3">
                <Users className="h-6 w-6 text-[#a8753b]" />
                <h2 className="text-2xl font-semibold">
                  Staff Directory
                </h2>
              </div>

              <p className="mt-2 text-sm text-stone-500">
                {loadingUsers
                  ? "Loading staff accounts..."
                  : `${waiters.length} waiter account(s) in loaded records`}
              </p>
            </div>

            <button
              type="button"
              onClick={() => void loadUsers()}
              disabled={loadingUsers || actionLoading}
              className="inline-flex items-center gap-2 rounded-sm border border-stone-200 px-4 py-2 text-sm font-semibold hover:bg-stone-50 disabled:opacity-50"
            >
              <RefreshCw className="h-4 w-4" />
              Refresh
            </button>
          </div>

          <div className="relative mb-6">
            <Search className="absolute left-4 top-3.5 h-5 w-5 text-stone-400" />

            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search waiters by name or email"
              className="w-full rounded-sm border border-stone-200 py-3 pl-12 pr-4 outline-none focus:border-[#a8753b]"
            />
          </div>

          {actionError && (
            <p
              role="alert"
              className="mb-5 rounded-sm bg-red-50 p-4 text-sm text-red-700"
            >
              {actionError}
            </p>
          )}

          {actionSuccess && (
            <p
              role="status"
              className="mb-5 rounded-sm bg-green-50 p-4 text-sm text-green-800"
            >
              {actionSuccess}
            </p>
          )}

          {listError ? (
            <p
              role="alert"
              className="rounded-sm bg-red-50 p-4 text-sm text-red-700"
            >
              {listError}
            </p>
          ) : loadingUsers ? (
            <p className="py-12 text-center text-sm text-stone-500">
              Loading staff directory...
            </p>
          ) : filteredWaiters.length === 0 ? (
            <div className="rounded-sm bg-cream px-6 py-12 text-center">
              <Users className="mx-auto mb-3 h-8 w-8 text-stone-400" />
              <p className="font-semibold">No waiters found</p>
              <p className="mt-2 text-sm text-stone-500">
                {search
                  ? "Try a different name or email."
                  : "Created waiter accounts will appear here."}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="border-b border-stone-200 bg-cream">
                  <tr>
                    <th className="px-4 py-4 font-semibold">
                      Staff Member
                    </th>
                    <th className="px-4 py-4 font-semibold">
                      Email
                    </th>
                    <th className="px-4 py-4 font-semibold">
                      Role
                    </th>
                    <th className="px-4 py-4 font-semibold">
                      Status
                    </th>
                    <th className="px-4 py-4 font-semibold">
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredWaiters.map((user) => {
                    const isSelf =
                      !session?.user?.id ||
                      session.user.id === user.id;

                    return (
                      <tr
                        key={user.id}
                        className="border-b border-stone-100 last:border-0"
                      >
                        <td className="px-4 py-4 font-semibold">
                          {user.name}
                        </td>

                        <td className="px-4 py-4 text-stone-600">
                          {user.email}
                        </td>

                        <td className="px-4 py-4">
                          <span className="rounded-full bg-[#e8eee9] px-3 py-1 text-xs font-medium">
                            Waiter
                          </span>
                        </td>

                        <td className="px-4 py-4">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                              user.banned
                                ? "bg-red-50 text-red-700"
                                : "bg-green-50 text-green-700"
                            }`}
                          >
                            {user.banned ? "Suspended" : "Active"}
                          </span>
                        </td>

                        <td className="px-4 py-4">
                          <div className="flex flex-wrap gap-2">
                            {user.banned ? (
                              <button
                                type="button"
                                disabled={actionLoading || isSelf}
                                onClick={() =>
                                  openAction("reactivate", user)
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-green-200 px-3 py-2 text-xs font-semibold text-green-700 hover:bg-green-50 disabled:opacity-50"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Reactivate
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={actionLoading || isSelf}
                                onClick={() =>
                                  openAction("suspend", user)
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                              >
                                <Ban className="h-3.5 w-3.5" />
                                Suspend
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={actionLoading || isSelf}
                              onClick={() =>
                                openAction("revoke", user)
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-3 py-2 text-xs font-semibold hover:bg-stone-50 disabled:opacity-50"
                            >
                              <LogOut className="h-3.5 w-3.5" />
                              Sign Out
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {totalUsers > PAGE_SIZE && (
            <p className="mt-5 text-xs text-stone-500">
              Showing the first {PAGE_SIZE} waiter
              records. Pagination will be added for larger teams.
            </p>
          )}

          <p className="mt-6 text-xs text-stone-500">
            Staff controls require administrator permissions.
            Account deletion is not available from this page.
          </p>
        </section>
      </div>

      {/* Confirmation Dialog */}
      {pendingAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="presentation"
        >
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="staff-action-title"
            aria-describedby="staff-action-description"
            className="w-full max-w-md rounded-sm bg-white p-7 shadow-2xl"
          >
            <div className="mb-5 flex items-center justify-between">
              <div className="flex h-12 w-12 items-center justify-center rounded-sm bg-amber-50">
                <AlertTriangle className="h-6 w-6 text-amber-700" />
              </div>

              <button
                type="button"
                disabled={actionLoading}
                onClick={() => setPendingAction(null)}
                aria-label="Close confirmation"
                className="rounded-lg p-2 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <h2
              id="staff-action-title"
              className="font-serif text-2xl font-semibold"
            >
              {actionTitle}
            </h2>

            <p className="mt-3 font-semibold">
              {pendingAction.user.name}
            </p>

            <p className="text-sm text-stone-500">
              {pendingAction.user.email}
            </p>

            <p
              id="staff-action-description"
              className="mt-5 text-sm leading-relaxed text-stone-600"
            >
              {actionDescription}
            </p>

            <div className="mt-7 flex gap-3">
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => setPendingAction(null)}
                className="flex-1 rounded-sm border border-stone-200 px-4 py-3 text-sm font-semibold hover:bg-stone-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={actionLoading}
                onClick={() => void confirmAction()}
                className="flex-1 rounded-sm bg-[#172720] px-4 py-3 text-sm font-semibold text-white hover:bg-[#294438] disabled:opacity-50"
              >
                {actionLoading ? "Processing..." : "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}