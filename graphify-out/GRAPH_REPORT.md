# Graph Report - src  (2026-12-02)

## Corpus Check
- 361 files · ~252,077 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 2632 nodes · 9462 edges · 89 communities (87 shown, 2 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 50 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Core API Routes
- Push Notifications & Dares
- Corner Projects API
- Calendar & Happenings
- Journey Item Views
- AI Assistant & Rate Limits
- Admin Extras Store
- Trip Board & Place Finder
- App Layouts & Pages
- Corner Documents UI
- Milano Guide
- Chapter & Jelly Memory UI
- Assistant & Jelly Chats UI
- Jelly State Store
- Sound & Celebrations
- Money Reports
- Money Parsing & Model
- Trip Legs & Routing
- Letters & Composer
- Trip Stops API
- Jelly Character Lines
- Admin Dashboard
- Love Wall & Scrapbook
- Admin Friends API
- WhatsApp Expense Bot
- Jelly Mail
- Music Chords
- Money UI
- Place Details & Photos
- Home Dashboard
- Keepsakes Pages
- Jelly Home & Shop
- Moments & Recorder
- Bingo
- Call Planner & Overlap
- Daily Brief & Facts
- Trip Details API
- Data Layer
- Gift Scene Intro
- Spotify Radio Chip
- Admin & Home Pages
- Radio Decks
- Morning Brief & Reminders
- Trip Jelly Panel & Map
- Jelly Voice
- Jelly Games
- Stop Drawer & Gallery
- Jelly World & Mood
- Session & Auth
- Lookbook & Pinterest
- Place Search
- Meetup Planner UI
- Music Instruments
- Trip Jelly Logic
- Google Calendar Integration
- Journey Page
- Money Insights
- Daily Digest
- Meetup RSVP API
- Invites & Friends
- Corner & Jelly Pages
- Jelly & Audio Settings
- Expense Insights API
- Meetup Prefs API
- Corner Home
- Trips Pages
- Nudges
- Local DB & Media
- World Clocks
- Lookbook API
- Money Take
- WhatsApp Summaries
- Uploads & Media API
- Root Layout & SW
- Photo Bouquet
- Jelly Memory Facts
- Invite Install
- Wall Layout & Music Player
- Reminders
- Mood Picker
- Notify Toggle
- Today Card & Italian
- FX Rates
- Print Book
- Checklist
- Sound Settings
- Time Zones
- Privacy Page
- Terms Page

## God Nodes (most connected - your core abstractions)
1. `isResponse()` - 269 edges
2. `json()` - 255 edges
3. `requireSession()` - 242 edges
4. `fail()` - 210 edges
5. `sfx()` - 205 edges
6. `api()` - 119 edges
7. `PageHead()` - 73 edges
8. `put()` - 61 edges
9. `Sfx` - 47 edges
10. `getSession()` - 46 edges

## Surprising Connections (you probably didn't know these)
- `LettersPage()` --indirect_call--> `hideIfLocked()`  [INFERRED]
  app/home/letters/page.tsx → lib/data.ts
- `run()` --calls--> `sfx()`  [EXTRACTED]
  components/admin/Admin.tsx → lib/sound.ts
- `revert()` --calls--> `api()`  [EXTRACTED]
  components/admin/Admin.tsx → lib/upload-client.ts
- `save()` --calls--> `sfx()`  [EXTRACTED]
  components/admin/Admin.tsx → lib/sound.ts
- `add()` --calls--> `uploadFile()`  [EXTRACTED]
  components/admin/Admin.tsx → lib/upload-client.ts

## Import Cycles
- None detected.

## Communities (89 total, 2 thin omitted)

### Community 0 - "Core API Routes"
Cohesion: 0.06
Nodes (77): POST(), GET(), POST(), DELETE(), POST(), PUT(), Ctx, DELETE() (+69 more)

### Community 1 - "Push Notifications & Dares"
Cohesion: 0.05
Nodes (57): POST(), MOODS, POST(), Ctx, DELETE(), POST(), POST(), POST() (+49 more)

### Community 2 - "Corner Projects API"
Cohesion: 0.07
Nodes (62): Ctx, DELETE(), PATCH(), Ctx, DELETE(), PATCH(), GET(), MODES (+54 more)

### Community 3 - "Calendar & Happenings"
Cohesion: 0.06
Nodes (59): GET(), GET(), CalendarPage(), dynamic, addDays(), Agenda(), Calendar(), pick() (+51 more)

### Community 4 - "Journey Item Views"
Cohesion: 0.05
Nodes (53): fileName(), Film(), FilmItem, fmt(), ItemView(), Note(), Of, Photo() (+45 more)

### Community 5 - "AI Assistant & Rate Limits"
Cohesion: 0.07
Nodes (56): ASK, askAssistant(), askJelly(), priorTokens(), AssistantKeyRejected, AssistantReply, BASE(), bytesOf() (+48 more)

### Community 6 - "Admin Extras Store"
Cohesion: 0.06
Nodes (51): POST(), PUT(), POST(), POST(), POST(), Ctx, DELETE(), PATCH() (+43 more)

### Community 7 - "Trip Board & Place Finder"
Cohesion: 0.07
Nodes (50): Found, Pick, PlaceFinder(), Result, DAY_COLOURS, dayColour(), LegBubble(), LegView (+42 more)

### Community 8 - "App Layouts & Pages"
Cohesion: 0.10
Nodes (32): AdminLayout(), dynamic, ChapterPage(), dynamic, HomeLayout(), LookbookPage(), MomentsPage(), ScrapbookPage() (+24 more)

### Community 9 - "Corner Documents UI"
Cohesion: 0.10
Nodes (40): edited(), Documents(), upload(), KIND, Elements(), Fabrics(), LOCAL_FONTS, Palettes() (+32 more)

### Community 10 - "Milano Guide"
Cohesion: 0.07
Nodes (45): PassportPage(), AROUND, BEACH_REGIONS, catOf(), Face(), GoogleRating(), ListButton(), Milano() (+37 more)

### Community 11 - "Chapter & Jelly Memory UI"
Cohesion: 0.08
Nodes (53): Card(), act(), patch(), run(), Chapter(), remove(), save(), toggleShare() (+45 more)

### Community 12 - "Assistant & Jelly Chats UI"
Cohesion: 0.08
Nodes (45): Answer(), Assistant(), ask(), askText(), chatList(), remove(), rename(), studio() (+37 more)

### Community 13 - "Jelly State Store"
Cohesion: 0.07
Nodes (46): addChat(), addEvent(), addGame(), addPets(), arrange(), buy(), Achievement, ACHIEVEMENTS (+38 more)

### Community 14 - "Sound & Celebrations"
Cohesion: 0.07
Nodes (43): burst(), Celebration(), COLORS, useCount(), CHEERS, clean(), lineKey(), SpeakButton() (+35 more)

### Community 15 - "Money Reports"
Cohesion: 0.10
Nodes (37): GET(), POST(), PUT(), isEmail(), daysIn(), banner(), bar(), body() (+29 more)

### Community 16 - "Money Parsing & Model"
Cohesion: 0.08
Nodes (42): addDays(), addDays(), base(), byCatOf(), CATEGORIES, Currency, eur(), fallbackFor() (+34 more)

### Community 17 - "Trip Legs & Routing"
Cohesion: 0.08
Nodes (41): chooseLeg(), eur(), explain(), haversineKm(), INTERCITY_KM, LABEL, label(), LatLng (+33 more)

### Community 18 - "Letters & Composer"
Cohesion: 0.07
Nodes (36): fmt(), Letters(), choose(), locked(), PAPERS, Player(), SERVICE, SongCard() (+28 more)

### Community 19 - "Trip Stops API"
Cohesion: 0.11
Nodes (37): POST(), Ctx, DELETE(), mine(), Ctx, DELETE(), happeningById(), Media (+29 more)

### Community 20 - "Jelly Character Lines"
Cohesion: 0.08
Nodes (37): Brief, Bubble, checkIn(), daysSince(), decks, EVERY, Friend, nextFact() (+29 more)

### Community 21 - "Admin Dashboard"
Cohesion: 0.08
Nodes (34): Activity, ActivityView(), Admin(), ChapterExtras(), add(), ChapterRef, EmailBox(), EMPTY_OCC (+26 more)

### Community 22 - "Love Wall & Scrapbook"
Cohesion: 0.11
Nodes (29): Album(), LoveWall(), photoIds(), PostBody(), tappable(), TILTS, viewerPhotos(), when() (+21 more)

### Community 23 - "Admin Friends API"
Cohesion: 0.11
Nodes (29): POST(), DELETE(), GET(), POST(), DELETE(), DELETE(), POST(), DELETE() (+21 more)

### Community 24 - "WhatsApp Expense Bot"
Cohesion: 0.11
Nodes (35): POST(), categoryOf(), kindOf(), getExpense(), removeExpense(), addDays(), B, bar() (+27 more)

### Community 25 - "Jelly Mail"
Cohesion: 0.16
Nodes (35): JELLY_RESET, achievementMail(), amazing(), chatsLookLow(), DEFAULTS, digestMail(), eachFriend(), esc() (+27 more)

### Community 26 - "Music Chords"
Cohesion: 0.06
Nodes (33): Am, Am7, Bb, C, C7, Cadd9, Cmaj7, Dm (+25 more)

### Community 27 - "Money UI"
Cohesion: 0.13
Nodes (33): AddSpend(), BudgetEditor(), Cat, dayName(), EditSpend(), eur(), inOf(), inr() (+25 more)

### Community 28 - "Place Details & Photos"
Cohesion: 0.10
Nodes (33): GET(), empty(), fetchFresh(), findGoogleId(), getDetails(), googleDetails(), googleHeaders(), googleMedia() (+25 more)

### Community 29 - "Home Dashboard"
Cohesion: 0.12
Nodes (25): AtelierMark(), hourIn(), CornerCounts, Corners(), Badge(), Counts, Dashboard(), drop (+17 more)

### Community 30 - "Keepsakes Pages"
Cohesion: 0.11
Nodes (23): BingoPage(), JarPage(), LettersPage(), MilanoPage(), WallJar(), HEARTS, NOTE_COLORS, TINT (+15 more)

### Community 31 - "Jelly Home & Shop"
Cohesion: 0.09
Nodes (30): Games(), Data, GROUPS, JellyHome(), buy(), change(), onUp(), pet() (+22 more)

### Community 32 - "Moments & Recorder"
Cohesion: 0.11
Nodes (27): ago(), Friend, FriendMoments(), LatestMoment(), MomentMedia(), MySentMoments(), remove(), Reactions() (+19 more)

### Community 33 - "Bingo"
Cohesion: 0.09
Nodes (25): Bingo(), complete(), linesDone(), undo(), burst(), COLORS, Dares(), Done (+17 more)

### Community 34 - "Call Planner & Overlap"
Cohesion: 0.13
Nodes (25): CallPlanner(), clock(), Group, hhmm(), names(), offset(), pct(), phaseOf() (+17 more)

### Community 35 - "Daily Brief & Facts"
Cohesion: 0.14
Nodes (23): GET(), Fact, FACTS, Brief, briefSaid(), buildBrief(), clock(), dayIn() (+15 more)

### Community 36 - "Trip Details API"
Cohesion: 0.20
Nodes (23): Ctx, GET(), GET(), Ctx, GET(), POST(), Ctx, DELETE() (+15 more)

### Community 37 - "Data Layer"
Cohesion: 0.18
Nodes (26): LovePage(), createProject(), addDare(), addJarNote(), addLetter(), addPost(), addTip(), addWish() (+18 more)

### Community 38 - "Gift Scene Intro"
Cohesion: 0.13
Nodes (16): Home(), GiftScene(), MusicNote(), Pt, Stage, GiftTag(), Unlocked, Note (+8 more)

### Community 39 - "Spotify Radio Chip"
Cohesion: 0.11
Nodes (17): Controller, IFrameAPI, LABEL, RadioChip(), connect(), disconnect(), playItalia(), spotifyApi() (+9 more)

### Community 40 - "Admin & Home Pages"
Cohesion: 0.24
Nodes (22): AdminPage(), HomePage(), Wall(), bingo, milano, places, getBingo(), listLetters() (+14 more)

### Community 41 - "Radio Decks"
Cohesion: 0.14
Nodes (23): ALL, Deck, decks, emit(), fadeTo(), Mood, moodNow(), next() (+15 more)

### Community 42 - "Morning Brief & Reminders"
Cohesion: 0.16
Nodes (22): AddReminder(), add(), clock(), inAnHour(), MorningBrief(), store, todayHere(), tz() (+14 more)

### Community 43 - "Trip Jelly Panel & Map"
Cohesion: 0.11
Nodes (17): DiffCol(), diffDays(), JellyPanel(), act(), OP, Props, Row, photoSrc() (+9 more)

### Community 44 - "Jelly Voice"
Cohesion: 0.17
Nodes (19): GET(), ANSWER_DIRECTION, pieces(), speechText(), VOICE, getChatAny(), allowance(), BASE() (+11 more)

### Community 45 - "Jelly Games"
Cohesion: 0.16
Nodes (21): BubblePop(), start(), Done, EndCard(), GAMES, img(), JellySays(), flash() (+13 more)

### Community 46 - "Stop Drawer & Gallery"
Cohesion: 0.12
Nodes (14): dirUrl(), https(), mapsUrl(), Props, SOURCE, StopDrawer(), goTo(), https() (+6 more)

### Community 47 - "Jelly World & Mood"
Cohesion: 0.19
Nodes (22): getMood(), milanDay(), MoodDoc, goalOf(), progressOf(), memoryText(), friendship(), occasionSeasons() (+14 more)

### Community 48 - "Session & Auth"
Cohesion: 0.17
Nodes (14): POST(), GET(), page(), GET(), Role, unsubscribe(), createSession(), readSessionToken() (+6 more)

### Community 49 - "Lookbook & Pinterest"
Cohesion: 0.17
Nodes (17): LookGrid(), PinEmbed(), PinterestEmbed(), usePinterest(), Window, send(), fmt(), fmtDay() (+9 more)

### Community 50 - "Place Search"
Cohesion: 0.18
Nodes (18): POST(), counted(), cache, geocodeTown(), Hit, MILANO, Near, OSM() (+10 more)

### Community 51 - "Meetup Planner UI"
Cohesion: 0.17
Nodes (18): MeetupsPage(), clockIn(), Data, first(), Friend, local(), MeetupPlanner(), cancel() (+10 more)

### Community 52 - "Music Instruments"
Cohesion: 0.29
Nodes (7): hz(), instruments(), env(), gain(), noise(), osc(), pluckBuf()

### Community 53 - "Trip Jelly Logic"
Cohesion: 0.16
Nodes (19): BASICS, Change, Entry, KIND, MILANO, PLAN_DAYS, planHash(), proposePlan() (+11 more)

### Community 54 - "Google Calendar Integration"
Cohesion: 0.22
Nodes (17): Ctx, accessToken(), AUTH(), CAL(), cancelMeet(), consentUrl(), createMeet(), emailOf() (+9 more)

### Community 55 - "Journey Page"
Cohesion: 0.19
Nodes (12): dynamic, exists(), extraItems(), fmtDay(), JourneyPage(), resolver(), pick(), JourneyExtra (+4 more)

### Community 56 - "Money Insights"
Cohesion: 0.20
Nodes (16): Budget, Expense, facts(), Facts, isWeekend(), perDay(), sumBy(), factSheet() (+8 more)

### Community 57 - "Daily Digest"
Cohesion: 0.22
Nodes (15): GET(), listAllChats(), listAllItems(), between(), first(), runDaily(), listDares(), listJar() (+7 more)

### Community 58 - "Meetup RSVP API"
Cohesion: 0.22
Nodes (14): DELETE(), PATCH(), Ctx, POST(), WORD, GET(), isRsvp(), Meetup (+6 more)

### Community 59 - "Invites & Friends"
Cohesion: 0.18
Nodes (15): GET(), addedFriends(), addFriend(), DEMO_INVITES, findInvite(), fromEnv(), getInvites(), Invite (+7 more)

### Community 60 - "Corner & Jelly Pages"
Cohesion: 0.28
Nodes (13): GET(), dynamic, ProjectPage(), dynamic, JellysCorner(), MailPrefs(), flip(), assistantReady() (+5 more)

### Community 61 - "Jelly & Audio Settings"
Cohesion: 0.20
Nodes (14): POST(), GET(), PATCH(), AudioPrefs, cleanPrefs(), DEFAULT_PREFS, vol(), fresh() (+6 more)

### Community 62 - "Expense Insights API"
Cohesion: 0.30
Nodes (11): GET(), GET(), GET(), MoneyPage(), CategoryId, milanDay(), buildReport(), getBudget() (+3 more)

### Community 63 - "Meetup Prefs API"
Cohesion: 0.27
Nodes (13): PUT(), view(), first(), GET(), POST(), friendEmails(), googleAccount(), googleLinked() (+5 more)

### Community 64 - "Corner Home"
Cohesion: 0.17
Nodes (9): dynamic, MyCorner(), CATEGORY_LOOK, CornerHome(), CreateForm(), Filter, listProjects(), CATEGORIES (+1 more)

### Community 65 - "Trips Pages"
Cohesion: 0.22
Nodes (8): dynamic, dynamic, Trips(), dynamic, WallTrips(), fmt(), TripsHome(), listTripsFor()

### Community 66 - "Nudges"
Cohesion: 0.21
Nodes (12): ago(), InboxItem(), send(), LINES, LoveBack(), NudgeInbox(), NudgeSend(), send() (+4 more)

### Community 67 - "Local DB & Media"
Cohesion: 0.23
Nodes (13): colFile(), deleteMediaFile(), locks, MEDIA_DIR, readLocal(), saveLocalMedia(), signedDownload(), signedUpload() (+5 more)

### Community 68 - "World Clocks"
Cohesion: 0.25
Nodes (12): ClockStamp(), dayInfo(), timeIn(), useNow(), cityOf(), Face(), FIXED, Place (+4 more)

### Community 69 - "Lookbook API"
Cohesion: 0.28
Nodes (10): POST(), Ctx, DELETE(), PATCH(), cleanTags(), POST(), getLook(), newLookId() (+2 more)

### Community 70 - "Money Take"
Cohesion: 0.26
Nodes (12): eur(), InOut(), JellyTake(), Pie(), Share, Slice, slicesOf(), Take (+4 more)

### Community 71 - "WhatsApp Summaries"
Cohesion: 0.50
Nodes (13): monthOf(), summary(), budgetText(), catsText(), data(), eur(), handleText(), lastText() (+5 more)

### Community 72 - "Uploads & Media API"
Cohesion: 0.29
Nodes (9): POST(), GET(), Ctx, POST(), PUT(), getMedia(), markMediaReady(), usingSupabase (+1 more)

### Community 73 - "Root Layout & SW"
Cohesion: 0.20
Nodes (5): metadata, RootLayout(), viewport, PREWARM_PAGES, RegisterSW()

### Community 74 - "Photo Bouquet"
Cohesion: 0.18
Nodes (11): BACK, bloom, bouquet, BouquetState, bow, Carnation(), ease, FRONT (+3 more)

### Community 75 - "Jelly Memory Facts"
Cohesion: 0.32
Nodes (11): cleanFact(), editFact(), Fact, forget(), MAX_FACTS, memories(), Memory, remember() (+3 more)

### Community 76 - "Invite Install"
Cohesion: 0.24
Nodes (6): Invite(), Props, InstallEvent, InviteInstall(), isStandalone(), Platform

### Community 77 - "Wall Layout & Music Player"
Cohesion: 0.29
Nodes (9): dynamic, WallLayout(), MusicPlayer(), seenKey(), touchFriendSeen(), playTheme(), themeFor(), markUnlocked() (+1 more)

### Community 78 - "Reminders"
Cohesion: 0.31
Nodes (10): addReminder(), isRepeat(), MAX_REMINDERS, newReminderId(), nextAt(), partsIn(), Reminder, Repeat (+2 more)

### Community 79 - "Mood Picker"
Cohesion: 0.36
Nodes (7): MoodPicker(), pick(), MoodStatus(), useMood(), MoodId, MOODS, MoodState

### Community 80 - "Notify Toggle"
Cohesion: 0.36
Nodes (8): explain(), isBrave(), isIOS(), keyBytes(), NotifyToggle(), turnOn(), standalone(), State

### Community 81 - "Today Card & Italian"
Cohesion: 0.39
Nodes (6): speak(), Today, TodayCard(), Phrase, phrases, randomPhrase()

### Community 82 - "FX Rates"
Cohesion: 0.46
Nodes (7): ER(), FRANK(), fromEcb(), fromEr(), get(), ok(), Rate

### Community 83 - "Print Book"
Cohesion: 0.57
Nodes (5): BookPage(), fmt(), fmtDay(), PrintButton(), postMedia()

### Community 84 - "Checklist"
Cohesion: 0.52
Nodes (4): ChecklistPage(), Checklist(), CheckItem, checklist

### Community 85 - "Sound Settings"
Cohesion: 0.29
Nodes (6): CORNERS, Level(), THEME_NAMES, ThemeId, MOOD_NAMES, radioSkip()

### Community 86 - "Time Zones"
Cohesion: 0.48
Nodes (6): cityOf(), flown(), guess(), people(), Person, ZoneDoc

## Knowledge Gaps
- **2 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `sfx()` connect `Chapter & Jelly Memory UI` to `Calendar & Happenings`, `App Layouts & Pages`, `Corner Documents UI`, `Milano Guide`, `Assistant & Jelly Chats UI`, `Sound & Celebrations`, `Letters & Composer`, `Jelly Character Lines`, `Admin Dashboard`, `Love Wall & Scrapbook`, `Music Chords`, `Money UI`, `Home Dashboard`, `Keepsakes Pages`, `Jelly Home & Shop`, `Moments & Recorder`, `Bingo`, `Gift Scene Intro`, `Spotify Radio Chip`, `Morning Brief & Reminders`, `Jelly Games`, `Lookbook & Pinterest`, `Meetup Planner UI`, `Corner & Jelly Pages`, `Corner Home`, `Nudges`, `World Clocks`, `Money Take`, `Wall Layout & Music Player`, `Mood Picker`, `Notify Toggle`, `Checklist`, `Sound Settings`?**
  _High betweenness centrality (0.120) - this node is a cross-community bridge._
- **Should `Core API Routes` be split into smaller, more focused modules?**
  _Cohesion score 0.060719640179910044 - nodes in this community are weakly interconnected._
- **Why does `api()` connect `Chapter & Jelly Memory UI` to `Calendar & Happenings`, `Trip Board & Place Finder`, `Corner Documents UI`, `Milano Guide`, `Assistant & Jelly Chats UI`, `Letters & Composer`, `Jelly Character Lines`, `Admin Dashboard`, `Love Wall & Scrapbook`, `Money UI`, `Keepsakes Pages`, `Jelly Home & Shop`, `Moments & Recorder`, `Bingo`, `Spotify Radio Chip`, `Morning Brief & Reminders`, `Trip Jelly Panel & Map`, `Jelly Games`, `Lookbook & Pinterest`, `Meetup Planner UI`, `Corner & Jelly Pages`, `Corner Home`, `Trips Pages`, `Nudges`, `Mood Picker`, `Notify Toggle`, `Checklist`?**
  _High betweenness centrality (0.042) - this node is a cross-community bridge._
- **Should `Push Notifications & Dares` be split into smaller, more focused modules?**
  _Cohesion score 0.05094905094905095 - nodes in this community are weakly interconnected._
- **Why does `requireSession()` connect `Core API Routes` to `Push Notifications & Dares`, `Corner Projects API`, `Calendar & Happenings`, `Admin Extras Store`, `App Layouts & Pages`, `Money Reports`, `Trip Stops API`, `Admin Friends API`, `Place Details & Photos`, `Daily Brief & Facts`, `Trip Details API`, `Jelly Voice`, `Place Search`, `Google Calendar Integration`, `Meetup RSVP API`, `Corner & Jelly Pages`, `Jelly & Audio Settings`, `Expense Insights API`, `Meetup Prefs API`, `Lookbook API`, `Uploads & Media API`?**
  _High betweenness centrality (0.038) - this node is a cross-community bridge._
- **Should `Corner Projects API` be split into smaller, more focused modules?**
  _Cohesion score 0.0669710806697108 - nodes in this community are weakly interconnected._
- **Should `Calendar & Happenings` be split into smaller, more focused modules?**
  _Cohesion score 0.0635814889336016 - nodes in this community are weakly interconnected._