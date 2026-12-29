
"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";

import { authClient } from "@/lib/auth-client";

export default function AccountSettings() {
  const router = useRouter();

  const { data: session, isPending, refetch } = authClient.useSession();

  const [name, setName] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [isSavingName, setIsSavingName] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const user = session?.user;

  useEffect(() => {
    if (user) {
      setName(user.name ?? "");
    }
  }, [user?.id, user?.name]);

  const inputClassName =
    "mt-2 w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-ring focus:ring-2 focus:ring-ring/20";

  const buttonClassName =
    "inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

  async function handleUpdateName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isSavingName) return;

    const trimmedName = name.trim();

    if (!trimmedName) {
      toast.error("Name cannot be empty.");
      return;
    }

    if (trimmedName.length > 100) {
      toast.error("Name cannot exceed 100 characters.");
      return;
    }

    if (trimmedName === user?.name) {
      toast.info("Your name has not changed.");
      return;
    }

    setIsSavingName(true);

    try {
      const result = await authClient.updateUser({
        name: trimmedName,
      });

      if (result.error) {
        toast.error(result.error.message || "Could not update your name.");
        return;
      }

      setName(trimmedName);
      await refetch();

      toast.success("Your name has been updated.");
    } catch {
      toast.error("Something went wrong while updating your name.");
    } finally {
      setIsSavingName(false);
    }
  }

  async function handleChangePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isChangingPassword) return;

    if (!currentPassword) {
      toast.error("Enter your current password.");
      return;
    }

    if (newPassword.length < 8) {
      toast.error("Your new password must be at least 8 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      toast.error("The new passwords do not match.");
      return;
    }

    if (currentPassword === newPassword) {
      toast.error("Your new password must be different.");
      return;
    }

    setIsChangingPassword(true);

    try {
      const result = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: true,
      });

      if (result.error) {
        toast.error(
          result.error.message || "Could not change your password.",
        );
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");

      toast.success("Your password has been changed.");
    } catch {
      toast.error("Something went wrong while changing your password.");
    } finally {
      setIsChangingPassword(false);
    }
  }

  async function handleSignOut() {
    if (isSigningOut) return;

    setIsSigningOut(true);

    try {
      const result = await authClient.signOut();

      if (result.error) {
        toast.error(result.error.message || "Could not sign out.");
        return;
      }

      router.replace("/login");
      router.refresh();
    } catch {
      toast.error("Something went wrong while signing out.");
    } finally {
      setIsSigningOut(false);
    }
  }

  if (isPending) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <p className="text-sm text-muted-foreground">
          Loading account...
        </p>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  function renderPasswordToggle(
    visible: boolean,
    onToggle: () => void,
    label: string,
  ) {
    return (
      <button
        type="button"
        onClick={onToggle}
        aria-label={visible ? `Hide ${label}` : `Show ${label}`}
        aria-pressed={visible}
        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {visible ? (
          <EyeOff className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Eye className="h-4 w-4" aria-hidden="true" />
        )}
      </button>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Account
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your profile and account security.
        </p>
      </div>

      {/* Profile information */}
      <section className="rounded-xl border border-border bg-card p-5 sm:p-6">
        <div className="mb-5">
          <h2 className="text-base font-semibold">
            Profile information
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Your personal account details.
          </p>
        </div>

        <div className="space-y-5">
          <div>
            <label
              className="text-sm font-medium"
              htmlFor="account-email"
            >
              Email address
            </label>

            <div className="mt-2 flex flex-wrap items-center gap-2">
              <input
                id="account-email"
                type="email"
                value={user.email}
                readOnly
                className={`${inputClassName} mt-0 flex-1`}
              />

              <span
                className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-medium ${
                  user.emailVerified
                    ? "bg-emerald-500/10 text-emerald-600"
                    : "bg-amber-500/10 text-amber-600"
                }`}
              >
                {user.emailVerified ? "Verified" : "Not verified"}
              </span>
            </div>

            <p className="mt-2 text-xs text-muted-foreground">
              Email address cannot be changed here.
            </p>
          </div>

          <form onSubmit={handleUpdateName} className="space-y-4">
            <div>
              <label
                className="text-sm font-medium"
                htmlFor="account-name"
              >
                Display name
              </label>

              <input
                id="account-name"
                type="text"
                autoComplete="name"
                maxLength={100}
                required
                value={name}
                onChange={(event) => setName(event.target.value)}
                className={inputClassName}
                placeholder="Your name"
              />
            </div>

            <button
              type="submit"
              disabled={
                isSavingName ||
                !name.trim() ||
                name.trim() === user.name
              }
              className={buttonClassName}
            >
              {isSavingName ? "Saving..." : "Save changes"}
            </button>
          </form>
        </div>
      </section>

      {/* Password */}
      <section className="rounded-xl border border-border bg-card p-5 sm:p-6">
        <div className="mb-5">
          <h2 className="text-base font-semibold">
            Change password
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Choose a strong password to protect your account.
          </p>
        </div>

        <form onSubmit={handleChangePassword} className="space-y-4">
          <div>
            <label
              className="text-sm font-medium"
              htmlFor="current-password"
            >
              Current password
            </label>

            <div className="relative">
              <input
                id="current-password"
                type={showCurrentPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                className={`${inputClassName} pr-12`}
                placeholder="Enter current password"
              />

              {renderPasswordToggle(
                showCurrentPassword,
                () => setShowCurrentPassword((value) => !value),
                "current password",
              )}
            </div>
          </div>

          <div>
            <label
              className="text-sm font-medium"
              htmlFor="new-password"
            >
              New password
            </label>

            <div className="relative">
              <input
                id="new-password"
                type={showNewPassword ? "text" : "password"}
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                required
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                className={`${inputClassName} pr-12`}
                placeholder="At least 8 characters"
              />

              {renderPasswordToggle(
                showNewPassword,
                () => setShowNewPassword((value) => !value),
                "new password",
              )}
            </div>
          </div>

          <div>
            <label
              className="text-sm font-medium"
              htmlFor="confirm-password"
            >
              Confirm new password
            </label>

            <div className="relative">
              <input
                id="confirm-password"
                type={showConfirmPassword ? "text" : "password"}
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className={`${inputClassName} pr-12`}
                placeholder="Repeat new password"
              />

              {renderPasswordToggle(
                showConfirmPassword,
                () => setShowConfirmPassword((value) => !value),
                "confirm password",
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={
              isChangingPassword ||
              !currentPassword ||
              !newPassword ||
              !confirmPassword
            }
            className={buttonClassName}
          >
            {isChangingPassword ? "Updating..." : "Update password"}
          </button>

          <p className="text-xs text-muted-foreground">
            Changing your password will sign out your other active sessions.
          </p>
        </form>
      </section>

      {/* Sign out */}
      <section className="rounded-xl border border-destructive/30 bg-card p-5 sm:p-6">
        <div className="mb-4">
          <h2 className="text-base font-semibold">
            Sign out
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Sign out of your Decision OS account on this device.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSignOut}
          disabled={isSigningOut}
          className="inline-flex items-center justify-center rounded-lg border border-destructive/40 px-4 py-2.5 text-sm font-medium text-destructive outline-none transition-colors hover:bg-destructive/10 focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSigningOut ? "Signing out..." : "Sign out"}
        </button>
      </section>
    </div>
  );
}
