"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import type { UpdateProfileRequest, UserPreferences } from "@krikbuzz/contracts";
import {
  AppHeader,
  Badge,
  BrandLogo,
  Button,
  FormError,
  Input,
  Label,
  PageContainer,
  SectionHeader,
  Switch,
} from "@krikbuzz/ui";
import { usePreferencesStore } from "@/stores/preferences.store";

import { updateProfileApi } from "../api/auth.api";
import { useAuth } from "../hooks/use-auth";
import { useLogout } from "../hooks/use-logout";
import { useAuthStore } from "../stores/auth.store";
import { AccountMenu } from "./account-menu";
import { AuthError } from "./auth-error";
import { UserAvatar } from "./user-avatar";

function validateAvatarInput(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return "Avatar URL must start with https:// or http://.";
    }
    if (trimmed.length > 512) {
      return "Avatar URL must be 512 characters or fewer.";
    }
    return null;
  } catch {
    return "Avatar must be a valid URL or left blank for initials.";
  }
}

export function ProfileView() {
  const router = useRouter();
  const { status, isInitializing, isAuthenticated, isExpired, user } = useAuth();
  const logout = useLogout();
  const prefs = usePreferencesStore();

  const [editing, setEditing] = useState(false);
  const [nameInput, setNameInput] = useState("");
  const [avatarInput, setAvatarInput] = useState("");
  const [draftPrefs, setDraftPrefs] = useState<UserPreferences>({
    language: prefs.language,
    reducedMotion: prefs.reducedMotion,
    dataSaver: prefs.dataSaver,
    liveAnnouncements: prefs.liveAnnouncements,
    keyboardShortcuts: prefs.keyboardShortcuts,
    voicePlayback: prefs.voicePlayback,
  });
  const [nameError, setNameError] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!isInitializing && !isAuthenticated && status !== "refreshing") {
      router.replace("/login?returnTo=/profile");
    }
  }, [isInitializing, isAuthenticated, status, router]);

  useEffect(() => {
    if (user) {
      setNameInput(user.name);
      setAvatarInput(user.avatar ?? "");
    }
  }, [user]);

  const updateMutation = useMutation({
    mutationFn: (payload: UpdateProfileRequest) => updateProfileApi(payload),
    onSuccess: (res) => {
      useAuthStore.getState().updateUser(res.user);
      prefs.setPreferences(res.preferences);
      setDraftPrefs(res.preferences);
      setEditing(false);
      setSavedNotice("Profile changes saved.");
    },
  });

  const handleStartEdit = () => {
    if (!user) return;
    setSavedNotice(null);
    setNameError(null);
    setAvatarError(null);
    setNameInput(user.name);
    setAvatarInput(user.avatar ?? "");
    setDraftPrefs({
      language: prefs.language,
      reducedMotion: prefs.reducedMotion,
      dataSaver: prefs.dataSaver,
      liveAnnouncements: prefs.liveAnnouncements,
      keyboardShortcuts: prefs.keyboardShortcuts,
      voicePlayback: prefs.voicePlayback,
    });
    setEditing(true);
  };

  const handleCancelEdit = () => {
    if (user) {
      setNameInput(user.name);
      setAvatarInput(user.avatar ?? "");
    }
    setNameError(null);
    setAvatarError(null);
    setEditing(false);
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setSavedNotice(null);

    const trimmedName = nameInput.trim();
    if (trimmedName.length < 1 || trimmedName.length > 50) {
      setNameError("Display name must be between 1 and 50 characters.");
      return;
    }
    setNameError(null);

    const avatarErr = validateAvatarInput(avatarInput);
    if (avatarErr) {
      setAvatarError(avatarErr);
      return;
    }
    setAvatarError(null);

    const payload: UpdateProfileRequest = {
      name: trimmedName,
      avatar: avatarInput.trim() === "" ? null : avatarInput.trim(),
      preferences: draftPrefs,
    };

    try {
      await updateMutation.mutateAsync(payload);
    } catch {
      // Handled via AuthError
    }
  };

  if (isInitializing || status === "refreshing") {
    return (
      <div className="min-h-screen bg-[var(--kb-paper)] text-[var(--kb-ink)]">
        <AppHeader left={<BrandLogo />} right={<AccountMenu />} />
        <PageContainer>
          <main id="main-content" className="mx-auto max-w-[720px] py-10">
            <div className="space-y-4 border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-6">
              <div className="h-7 w-44 animate-pulse rounded bg-[var(--kb-rule)]" />
              <div className="h-4 w-72 animate-pulse rounded bg-[var(--kb-rule)]" />
            </div>
          </main>
        </PageContainer>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <div className="min-h-screen bg-[var(--kb-paper)] text-[var(--kb-ink)]">
        <AppHeader left={<BrandLogo />} right={<AccountMenu />} />
        <PageContainer>
          <main id="main-content" className="mx-auto max-w-[520px] py-12">
            <div className="border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-6 space-y-4">
              <h1 className="kb-type-section text-2xl">
                {isExpired ? "Session expired" : "Sign in required"}
              </h1>
              <p className="text-sm text-[var(--kb-secondary)]">
                {isExpired
                  ? "Your session has expired. Please sign in again to manage your profile."
                  : "Sign in to view and edit your Krikbuzz Live profile."}
              </p>
              <Button variant="primary" asChild>
                <Link href="/login?returnTo=/profile">Sign in</Link>
              </Button>
            </div>
          </main>
        </PageContainer>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--kb-paper)] text-[var(--kb-ink)]">
      <AppHeader left={<BrandLogo />} right={<AccountMenu />} />

      <PageContainer>
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto max-w-[720px] space-y-8 py-8 focus:outline-none"
        >
          <SectionHeader
            title="Account Profile"
            subtitle="Manage your display name, avatar, and viewing preferences"
            accentRule
            action={
              !editing ? (
                <div className="flex items-center gap-2">
                  <Button variant="secondary" onClick={handleStartEdit}>
                    Edit profile
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={logout.isPending}
                    onClick={() => {
                      logout.mutate(undefined, {
                        onSettled: () => router.push("/"),
                      });
                    }}
                    className="text-[var(--kb-live)]"
                  >
                    {logout.isPending ? "Signing out…" : "Log out"}
                  </Button>
                </div>
              ) : null
            }
          />

          {savedNotice ? (
            <div
              role="status"
              aria-live="polite"
              className="rounded-[6px] border border-[var(--kb-pitch)] bg-[var(--kb-sheet)] px-4 py-3 text-sm font-semibold text-[var(--kb-pitch)]"
            >
              {savedNotice}
            </div>
          ) : null}

          <AuthError error={updateMutation.error} />

          <section
            aria-label="Account identity"
            className="border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-6"
          >
            <div className="flex flex-wrap items-center gap-4 border-b border-[var(--kb-rule)] pb-5">
              <UserAvatar name={user.name} avatar={user.avatar} size="lg" />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate text-xl font-bold text-[var(--kb-ink)]">{user.name}</h2>
                  <Badge tone={user.role === "admin" ? "amber" : "wash"}>
                    {user.role === "admin" ? "Administrator" : "Fan"}
                  </Badge>
                </div>
                <p className="truncate text-sm text-[var(--kb-secondary)]">{user.email}</p>
              </div>
            </div>

            {editing ? (
              <form onSubmit={handleSave} noValidate className="mt-6 space-y-5">
                <div className="space-y-1.5">
                  <Label htmlFor="profile-name">Display name</Label>
                  <Input
                    id="profile-name"
                    type="text"
                    maxLength={50}
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    hasError={Boolean(nameError)}
                    aria-describedby={nameError ? "profile-name-error" : undefined}
                  />
                  <FormError id="profile-name-error" message={nameError} />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="profile-avatar">Avatar URL (optional)</Label>
                  <Input
                    id="profile-avatar"
                    type="url"
                    placeholder="https://example.com/avatar.png"
                    value={avatarInput}
                    onChange={(e) => setAvatarInput(e.target.value)}
                    hasError={Boolean(avatarError)}
                    aria-describedby={avatarError ? "profile-avatar-error" : "profile-avatar-hint"}
                  />
                  <p id="profile-avatar-hint" className="text-xs text-[var(--kb-secondary)]">
                    Leave blank to display your initials. Only http:// and https:// URLs are
                    permitted.
                  </p>
                  <FormError id="profile-avatar-error" message={avatarError} />
                </div>

                <div className="space-y-3 border-t border-[var(--kb-rule)] pt-5">
                  <h3 className="kb-type-label text-[var(--kb-secondary)]">Preferences</h3>

                  <div className="flex items-center justify-between gap-4 py-1">
                    <div>
                      <Label htmlFor="pref-announcements">Live score announcements</Label>
                      <p className="text-xs text-[var(--kb-secondary)]">
                        Announce wickets and over completions to screen readers.
                      </p>
                    </div>
                    <Switch
                      id="pref-announcements"
                      checked={draftPrefs.liveAnnouncements}
                      onCheckedChange={(checked) =>
                        setDraftPrefs((p) => ({ ...p, liveAnnouncements: checked }))
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between gap-4 py-1">
                    <div>
                      <Label htmlFor="pref-reduced-motion">Reduced motion</Label>
                      <p className="text-xs text-[var(--kb-secondary)]">
                        Minimize non-essential transitions across the match centre.
                      </p>
                    </div>
                    <Switch
                      id="pref-reduced-motion"
                      checked={draftPrefs.reducedMotion}
                      onCheckedChange={(checked) =>
                        setDraftPrefs((p) => ({ ...p, reducedMotion: checked }))
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between gap-4 py-1">
                    <div>
                      <Label htmlFor="pref-data-saver">Data saver</Label>
                      <p className="text-xs text-[var(--kb-secondary)]">
                        Reduce secondary background updates on metered connections.
                      </p>
                    </div>
                    <Switch
                      id="pref-data-saver"
                      checked={draftPrefs.dataSaver}
                      onCheckedChange={(checked) =>
                        setDraftPrefs((p) => ({ ...p, dataSaver: checked }))
                      }
                    />
                  </div>

                  <div className="flex items-center justify-between gap-4 py-1">
                    <div>
                      <Label htmlFor="pref-shortcuts">Keyboard shortcuts</Label>
                      <p className="text-xs text-[var(--kb-secondary)]">
                        Enable single-key navigation shortcuts on desktop.
                      </p>
                    </div>
                    <Switch
                      id="pref-shortcuts"
                      checked={draftPrefs.keyboardShortcuts}
                      onCheckedChange={(checked) =>
                        setDraftPrefs((p) => ({ ...p, keyboardShortcuts: checked }))
                      }
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 border-t border-[var(--kb-rule)] pt-5">
                  <Button
                    type="submit"
                    variant="primary"
                    loading={updateMutation.isPending}
                    loadingLabel="Saving…"
                  >
                    Save changes
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={updateMutation.isPending}
                    onClick={handleCancelEdit}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            ) : (
              <dl className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <dt className="kb-type-label text-[var(--kb-secondary)]">Display Name</dt>
                  <dd className="mt-1 text-sm font-semibold text-[var(--kb-ink)]">{user.name}</dd>
                </div>
                <div>
                  <dt className="kb-type-label text-[var(--kb-secondary)]">Email</dt>
                  <dd className="mt-1 text-sm font-semibold text-[var(--kb-ink)]">{user.email}</dd>
                </div>
                <div>
                  <dt className="kb-type-label text-[var(--kb-secondary)]">Account Role</dt>
                  <dd className="mt-1 text-sm font-semibold text-[var(--kb-ink)]">
                    {user.role === "admin" ? "Administrator" : "Fan"}
                  </dd>
                </div>
                <div>
                  <dt className="kb-type-label text-[var(--kb-secondary)]">Live Announcements</dt>
                  <dd className="mt-1 text-sm font-semibold text-[var(--kb-ink)]">
                    {prefs.liveAnnouncements ? "Enabled" : "Disabled"}
                  </dd>
                </div>
              </dl>
            )}
          </section>
        </main>
      </PageContainer>
    </div>
  );
}
