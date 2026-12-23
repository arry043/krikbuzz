"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Alert,
  AppHeader,
  AskInput,
  Avatar,
  Badge,
  BallChip,
  BrandLogo,
  BrandMark,
  BrandWordmark,
  Button,
  ChatComposer,
  ChatMessage,
  Checkbox,
  CommentaryTimeline,
  ConnectionIndicator,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
  EDITORIAL_COLORS,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  InsightSummary,
  LeaderboardRow,
  LoadingState,
  OverStrip,
  OverSummary,
  PageContainer,
  PasswordInput,
  PlayerLedger,
  PredictionPanel,
  RadioGroup,
  RadioGroupItem,
  ScoreHeader,
  ScorecardTable,
  SectionHeader,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Toast,
} from "@krikbuzz/ui";

import {
  INITIAL_MATCH_PREVIEW_FIXTURE,
  PREVIEW_LEADERBOARD,
} from "@/features/dev/match-preview-fixtures";

const PALETTE_SWATCHES = Object.entries(EDITORIAL_COLORS).map(([name, hex]) => ({ name, hex }));

export default function DesignSystemPreviewPage() {
  const [nameInput, setNameInput] = useState("");
  const [showValidationError, setShowValidationError] = useState(true);
  const [selectedBucket, setSelectedBucket] = useState<"0-5" | "6-10" | "11+" | null>("6-10");
  const [chatDraft, setChatDraft] = useState("Great boundary through cover!");
  const [askDraft, setAskDraft] = useState("Who is the top scorer?");
  const [reducedMotionPreview, setReducedMotionPreview] = useState(false);
  const [toastOpen, setToastOpen] = useState(false);

  return (
    <div
      data-motion={reducedMotionPreview ? "reduced" : undefined}
      className="min-h-screen bg-[var(--kb-paper)] text-[var(--kb-ink)]"
    >
      <AppHeader
        left={<BrandLogo />}
        right={
          <div className="flex items-center gap-2">
            <Badge tone="amber">DEV DESIGN PREVIEW</Badge>
            <Button variant="secondary" asChild className="min-h-[44px] px-3 text-sm">
              <Link href="/dev/match-preview">Match Preview</Link>
            </Button>
          </div>
        }
      />

      <PageContainer>
        <main
          id="main-content"
          tabIndex={-1}
          className="space-y-10 py-6 focus:outline-none sm:py-8"
        >
          <h1 className="kb-type-section text-3xl text-[var(--kb-ink)] sm:text-4xl">
            Editorial Design System &amp; Component Preview
          </h1>

          <Alert tone="warning" title="Development-Only Design System Preview">
            Disabled in production builds. Demonstrates all DESIGN.md V2.0 tokens, self-hosted
            typography, accessible primitives, and illustrative cricket components.
          </Alert>

          {/* 1. Colors */}
          <section className="space-y-4">
            <SectionHeader title="1. Color Palette (DESIGN.md V2.0)" accentRule />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-6">
              {PALETTE_SWATCHES.map((swatch) => (
                <div
                  key={swatch.name}
                  className="border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-2.5"
                >
                  <div
                    className="h-12 w-full border border-[var(--kb-rule)]"
                    style={{ backgroundColor: swatch.hex }}
                  />
                  <p className="mt-2 text-xs font-bold text-[var(--kb-ink)]">{swatch.name}</p>
                  <p className="font-mono text-xs text-[var(--kb-secondary)]">{swatch.hex}</p>
                </div>
              ))}
            </div>
          </section>

          {/* 2. Typography */}
          <section className="space-y-4">
            <SectionHeader title="2. Typography Hierarchy" />
            <div className="space-y-3 border-y border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-4">
              <div className="bg-[var(--kb-pitch)] p-4 text-[var(--kb-on-pitch)]">
                <p className="kb-type-label text-[var(--kb-on-pitch-muted)]">
                  Score Display (Barlow Condensed 700)
                </p>
                <p className="kb-type-score">142/3</p>
                <p className="kb-type-over text-[var(--kb-on-pitch-muted)]">14.4 overs</p>
              </div>
              <p className="kb-type-team">Team Title — Source Sans 3 Bold</p>
              <p className="kb-type-section">Section Heading — Barlow Condensed 700</p>
              <p className="kb-type-commentary max-w-[65ch]">
                Commentary body (Source Sans 3 400): Kohli drives Starc crisply through extra cover
                for four.
              </p>
              <p className="kb-hindi text-base" lang="hi">
                Hindi (Noto Sans Devanagari): कोहली ने शानदार चौका लगाया।
              </p>
              <p className="text-xs text-[var(--kb-secondary)]">Metadata — Source Sans 3 13/18</p>
            </div>
          </section>

          {/* 3. Brand Identity */}
          <section className="space-y-4">
            <SectionHeader title="3. Brand Identity" />
            <div className="flex flex-wrap items-center gap-6">
              <div className="flex items-center gap-3 border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-4">
                <BrandMark size={32} variant="paper" />
                <BrandWordmark variant="paper" size="lg" />
              </div>
              <div className="flex items-center gap-3 bg-[var(--kb-pitch)] p-4">
                <BrandMark size={32} variant="pitch" />
                <BrandWordmark variant="pitch" size="lg" />
              </div>
              <div className="flex items-center gap-3 border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-4">
                <BrandMark size={20} variant="paper" simplified />
                <span className="text-xs text-[var(--kb-secondary)]">Simplified 20px icon</span>
              </div>
            </div>
          </section>

          {/* 4. Buttons, Controls & Forms */}
          <section className="space-y-4">
            <SectionHeader title="4. Buttons, Form Controls & Validation States" />
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="primary">Primary Action</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="secondary" selected>
                Selected
              </Button>
              <Button variant="primary" loading loadingLabel="Saving…">
                Save
              </Button>
              <Button variant="danger">Danger</Button>
              <Button variant="text">Text Link</Button>
              <Button variant="primary" disabled disabledReason="Window closed">
                Disabled
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <FormField
                id="preview-name"
                label="Display name"
                hint="1–50 characters"
                error={showValidationError && !nameInput ? "Display name is required." : null}
                required
              >
                {(a11y) => (
                  <Input
                    {...a11y}
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="Arif Ansari"
                  />
                )}
              </FormField>

              <FormField id="preview-password" label="Password" hint="8–128 characters">
                {(a11y) => <PasswordInput {...a11y} defaultValue="example-password" />}
              </FormField>
            </div>

            <div className="flex flex-wrap items-center gap-6">
              <label className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium">
                <Checkbox
                  checked={showValidationError}
                  onCheckedChange={(v) => setShowValidationError(Boolean(v))}
                />
                <span>Show validation error</span>
              </label>

              <label className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium">
                <Switch checked={reducedMotionPreview} onCheckedChange={setReducedMotionPreview} />
                <span>Reduced motion preview</span>
              </label>

              <div className="w-52">
                <Select defaultValue="en">
                  <SelectTrigger aria-label="Language selector">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="en">English</SelectItem>
                    <SelectItem value="hi">हिन्दी (Hindi)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <RadioGroup defaultValue="6-10" className="grid max-w-md grid-cols-3 gap-2">
              <RadioGroupItem value="0-5">0–5</RadioGroupItem>
              <RadioGroupItem value="6-10">6–10</RadioGroupItem>
              <RadioGroupItem value="11+">11+</RadioGroupItem>
            </RadioGroup>
          </section>

          {/* 5. Overlays & Navigation */}
          <section className="space-y-4">
            <SectionHeader title="5. Dialog, Sheet, Tabs & Toast" />
            <div className="flex flex-wrap items-center gap-3">
              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="secondary">Open Dialog</Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogTitle>Confirm Advance Delivery</DialogTitle>
                  <DialogDescription>
                    Example dialog with focus trapping, Escape-to-close, and trigger restoration.
                  </DialogDescription>
                  <div className="mt-4 flex justify-end gap-2">
                    <Button variant="primary">Confirm</Button>
                  </div>
                </DialogContent>
              </Dialog>

              <Sheet>
                <SheetTrigger asChild>
                  <Button variant="secondary">Open Sheet</Button>
                </SheetTrigger>
                <SheetContent side="right">
                  <SheetTitle>Match Navigation</SheetTitle>
                  <p className="mt-2 text-sm text-[var(--kb-secondary)]">
                    Accessible drawer component for mobile/tablet viewports.
                  </p>
                </SheetContent>
              </Sheet>

              <Button variant="secondary" onClick={() => setToastOpen((o) => !o)}>
                Toggle Toast
              </Button>
            </div>

            <Tabs defaultValue="live">
              <TabsList>
                <TabsTrigger value="live">Live</TabsTrigger>
                <TabsTrigger value="scorecard">Scorecard</TabsTrigger>
                <TabsTrigger value="insights">Insights</TabsTrigger>
              </TabsList>
              <TabsContent value="live">
                <p className="text-sm text-[var(--kb-secondary)]">Active tab panel content.</p>
              </TabsContent>
              <TabsContent value="scorecard">
                <p className="text-sm text-[var(--kb-secondary)]">Scorecard tab panel content.</p>
              </TabsContent>
              <TabsContent value="insights">
                <p className="text-sm text-[var(--kb-secondary)]">Insights tab panel content.</p>
              </TabsContent>
            </Tabs>
          </section>

          {/* 6. States */}
          <section className="space-y-4">
            <SectionHeader title="6. Loading, Empty, Error & Connection States" />
            <div className="flex flex-wrap gap-4 bg-[var(--kb-pitch)] p-4">
              <ConnectionIndicator status="live" reducedMotion={reducedMotionPreview} onPitch />
              <ConnectionIndicator status="catching_up" onPitch />
              <ConnectionIndicator status="reconnecting" onPitch />
              <ConnectionIndicator status="delayed" onPitch />
              <ConnectionIndicator status="offline" savedAtLabel="7:42 PM" onPitch />
            </div>
            <LoadingState label="Loading fixture preview" rows={2} />
            <EmptyState
              title="No predictions yet"
              description="Rankings appear after an over settles."
            />
            <ErrorState
              description="Could not reach the match stream."
              requestId="req-preview-01"
              action={<Button variant="secondary">Retry</Button>}
            />
          </section>

          {/* 7. Cricket Components */}
          <section className="space-y-5">
            <SectionHeader title="7. Cricket Components (Illustrative Fixture)" />
            <ScoreHeader
              fixtureTitle={INITIAL_MATCH_PREVIEW_FIXTURE.fixtureTitle}
              battingTeam={INITIAL_MATCH_PREVIEW_FIXTURE.battingTeam}
              runs={INITIAL_MATCH_PREVIEW_FIXTURE.runs}
              wickets={INITIAL_MATCH_PREVIEW_FIXTURE.wickets}
              overs={INITIAL_MATCH_PREVIEW_FIXTURE.overs}
              runRate={INITIAL_MATCH_PREVIEW_FIXTURE.runRate}
              feedStatus="live"
              reducedMotion={reducedMotionPreview}
            />
            <PlayerLedger
              batters={INITIAL_MATCH_PREVIEW_FIXTURE.batters}
              bowler={INITIAL_MATCH_PREVIEW_FIXTURE.bowler}
            />
            <OverStrip
              overNumber={15}
              balls={[
                ...INITIAL_MATCH_PREVIEW_FIXTURE.overBalls,
                {
                  seq: 3122,
                  runs: 6,
                  batRuns: 6,
                  extras: 0,
                  extraType: null,
                  isLegal: true,
                  isWicket: false,
                },
                {
                  seq: 3123,
                  runs: 5,
                  batRuns: 4,
                  extras: 1,
                  extraType: "no_ball",
                  isLegal: false,
                  isWicket: false,
                },
                {
                  seq: 3124,
                  runs: 0,
                  batRuns: 0,
                  extras: 0,
                  extraType: null,
                  isLegal: true,
                  isWicket: true,
                  dismissalKind: "caught",
                },
              ]}
            />
            <div className="flex flex-wrap items-center gap-2">
              <BallChip
                ball={{
                  seq: 1,
                  runs: 0,
                  batRuns: 0,
                  extras: 0,
                  extraType: null,
                  isLegal: true,
                  isWicket: false,
                }}
              />
              <BallChip
                ball={{
                  seq: 2,
                  runs: 1,
                  batRuns: 1,
                  extras: 0,
                  extraType: null,
                  isLegal: true,
                  isWicket: false,
                }}
              />
              <BallChip
                ball={{
                  seq: 3,
                  runs: 4,
                  batRuns: 4,
                  extras: 0,
                  extraType: null,
                  isLegal: true,
                  isWicket: false,
                }}
              />
              <BallChip
                ball={{
                  seq: 4,
                  runs: 6,
                  batRuns: 6,
                  extras: 0,
                  extraType: null,
                  isLegal: true,
                  isWicket: false,
                }}
              />
              <BallChip
                ball={{
                  seq: 5,
                  runs: 0,
                  batRuns: 0,
                  extras: 0,
                  extraType: null,
                  isLegal: true,
                  isWicket: true,
                }}
              />
              <BallChip
                ball={{
                  seq: 6,
                  runs: 1,
                  batRuns: 0,
                  extras: 1,
                  extraType: "wide",
                  isLegal: false,
                  isWicket: false,
                }}
              />
              <BallChip
                ball={{
                  seq: 7,
                  runs: 5,
                  batRuns: 4,
                  extras: 1,
                  extraType: "no_ball",
                  isLegal: false,
                  isWicket: false,
                }}
              />
              <BallChip
                ball={{
                  seq: 8,
                  runs: 1,
                  batRuns: 0,
                  extras: 1,
                  extraType: "wide",
                  isLegal: false,
                  isWicket: true,
                }}
              />
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="space-y-4">
                <OverSummary overNumber={14} runs={11} wickets={0} scoreAfterOver="134/3" />
                <CommentaryTimeline items={INITIAL_MATCH_PREVIEW_FIXTURE.commentary} />
              </div>

              <div className="space-y-4">
                <PredictionPanel
                  innings={1}
                  over={16}
                  windowStatus="open"
                  selectedBucket={selectedBucket}
                  onSelectBucket={setSelectedBucket}
                  headingAs="h3"
                />
                <PredictionPanel
                  innings={1}
                  over={15}
                  windowStatus="locked"
                  selectedBucket={null}
                  receipt={{ bucket: "6-10", status: "settled", points: 10, actualRuns: 8 }}
                  headingAs="h3"
                />
                <PredictionPanel
                  innings={1}
                  over={14}
                  windowStatus="closed"
                  selectedBucket={null}
                  receipt={{ bucket: "11+", status: "settled", points: 3, actualRuns: 9 }}
                  headingAs="h3"
                />
                <ul className="border-y border-[var(--kb-rule)] bg-[var(--kb-sheet)]">
                  {PREVIEW_LEADERBOARD.map((row) => (
                    <LeaderboardRow key={row.rank} {...row} />
                  ))}
                </ul>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-4">
                <div className="flex items-center gap-2 pb-2">
                  <Avatar name="Arif Ansari" size="sm" />
                  <span className="text-sm font-bold">Fan Chat</span>
                </div>
                <ChatMessage
                  authorName="Aarav Mehta"
                  text="Incredible timing from Kohli!"
                  timeLabel="18:04"
                />
                <ChatMessage authorName="Moderator" text="removed" timeLabel="18:05" removed />
                <ChatComposer value={chatDraft} onChange={setChatDraft} onSubmit={() => {}} />
              </div>

              <div className="space-y-4 border border-[var(--kb-rule)] bg-[var(--kb-sheet)] p-4">
                <AskInput value={askDraft} onChange={setAskDraft} onSubmit={() => {}} />
                <InsightSummary
                  innings={1}
                  status="ready"
                  paragraph="India built steady momentum through the middle overs with disciplined rotation and well-timed boundaries."
                  highlights={[
                    { text: "Kohli reaches 50 off 31 balls", ballSeqs: [3110] },
                    { text: "Starc removes opener with yorker", ballSeqs: [3082] },
                    { text: "14-run over accelerates run rate", ballSeqs: [3111, 3116] },
                  ]}
                />
              </div>
            </div>

            <ScorecardTable
              team="India"
              batting={INITIAL_MATCH_PREVIEW_FIXTURE.batters.map((b) => ({
                player: b.name,
                runs: b.runs,
                balls: b.balls,
                fours: b.fours,
                sixes: b.sixes,
                strikeRate: b.strikeRate,
                dismissalText: b.onStrike ? "not out (striker)" : "not out",
              }))}
              bowling={[
                {
                  player: INITIAL_MATCH_PREVIEW_FIXTURE.bowler.name,
                  overs: INITIAL_MATCH_PREVIEW_FIXTURE.bowler.overs,
                  maidens: INITIAL_MATCH_PREVIEW_FIXTURE.bowler.maidens,
                  runs: INITIAL_MATCH_PREVIEW_FIXTURE.bowler.runs,
                  wickets: INITIAL_MATCH_PREVIEW_FIXTURE.bowler.wickets,
                  economy: INITIAL_MATCH_PREVIEW_FIXTURE.bowler.economy,
                },
              ]}
            />
          </section>
        </main>
      </PageContainer>

      {toastOpen ? (
        <Toast message="Preview toast notification" onDismiss={() => setToastOpen(false)} />
      ) : null}
    </div>
  );
}
