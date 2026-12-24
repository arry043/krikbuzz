import type { Metadata } from "next";
import { ProfileView } from "@/features/auth";

export const metadata: Metadata = {
  title: "Profile — Krikbuzz Live",
  description: "Manage your Krikbuzz Live display name, avatar, and viewing preferences.",
};

export default function ProfilePage() {
  return <ProfileView />;
}
