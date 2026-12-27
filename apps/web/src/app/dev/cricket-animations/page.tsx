import { notFound } from "next/navigation";
import { CricketAnimationsDevClient } from "./cricket-animations-dev-client";

export const dynamic = "force-dynamic";

export default function CricketAnimationsDevPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return <CricketAnimationsDevClient />;
}
