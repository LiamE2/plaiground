/* PLAIGROUND · configuration
   Everything a facilitator might want to tweak lives here (no build step needed). */
(function () {
  'use strict';
  const FD = (window.FD = window.FD || {});

  FD.config = {
    version: '1.8.13',

    /* one guess per hint: hint 1 is free, every miss unlocks the next one */
    maxAttempts: 5,
    points: [100, 80, 60, 40, 20],

    /* The Speed Bonus: extra points for a fast answer, in the Daily Challenge only (whichever game mode the day is). It starts at `max` points for an instant answer and
       loses 1 point every `secondsPerPoint` seconds, so it reaches 0 after max x secondsPerPoint seconds (2 minutes). The Daily Challenge clock runs in real time, so it
       keeps ticking if you leave the game. */
    speedBonus: { max: 40, secondsPerPoint: 3 },
    /* Opening the Daily Challenge by accident: leave it (or close the page) within this many milliseconds, before answering anything, and its clock is forgotten, so the next visit
       starts a fresh one (see quickPeek in js/91-view-home.js) */
    dailyPeekMs: 3000,
    /* the Perfect Score badge: a Daily Feature Hunt solved on hint 1 in under this many milliseconds. It is the full score: the Speed Bonus only stays at its maximum (speedBonus.max) for the first
       secondsPerPoint seconds, so anything slower than that earns less than the most points a feature can. */
    perfectScoreMs: 3000,
    quickDrawMs: 10000,
    /* XP (drives ranks). Points are never multiplied, so scores stay fair for everyone. */
    dailyBonusXp: 25,
    newFeatureXp: 15,
    lossXp: 5,
    /* a live Daily Challenge streak adds bonus XP to every correct answer: +5% per streak day, up to +100% */
    streakXpPerDay: 0.05,
    streakXpMax: 1,
    /* the flame on the Stats page gets hotter with the Daily streak: warm from day 1, hot from this many days, blazing from this many */
    streakHeat: { hot: 7, blazing: 14 },

    /* the road to Copilot Champion (Champion is the top rank). Each rank needs more XP than the one before it, and each step is bigger than the last (500, 900, 1,600, 2,500, 3,500, 5,000, 6,000). */
    ranks: [
      { id: 'newcomer', name: 'Curious Newcomer', xp: 0, color: 'newcomer' },
      { id: 'explorer', name: 'Prompt Explorer', xp: 500, color: 'green' },
      { id: 'finder', name: 'Feature Finder', xp: 1400, color: 'yellow' },
      { id: 'wizard', name: 'Workflow Wizard', xp: 3000, color: 'orange' },
      { id: 'whisperer', name: 'Agent Whisperer', xp: 5500, color: 'pink' },
      { id: 'ace', name: 'Adoption Ace', xp: 9000, color: 'purple' },
      { id: 'coach', name: 'Copilot Coach', xp: 14000, color: 'navy' },
      { id: 'champion', name: 'Copilot Champion', xp: 20000, color: 'red' }
    ],

    /* Daily Challenge: weekdays only. It only ever uses the first dailyStages learning pathways (Copilot Foundations, Everyday Copilot, Copilot Power User and Agents & Advanced AI). */
    dailyEpoch: '2026-10-23',
    dailyStages: 4,
    /* ...and its game mode. From dailyKindsFrom, every group of three weekdays holds one Feature Hunt, one Scenario Match and one Prompt Pick day, in a random order
       (so the mix stays balanced and the same mode never comes up three times running). Earlier days were all Feature Hunt, as they always were. */
    dailyKinds: ['hunt', 'match', 'prompt'],
    dailyKindsFrom: '2026-11-17',
    /* Challenge numbers count weekdays only, so a Saturday or Sunday never moves the number (Friday #29, then Monday #30).
       This anchor keeps the count in step with the numbers players have already seen: Monday 16 November 2026 is #23. */
    dailyNumber: { date: '2026-11-16', number: 23 },

    /* Feature Hunt and Free Play are played in rounds, like Scenario Match and Prompt Pick: how many (the player chooses on the setup screen, and it remembers the choice).
       A game of one round is a single puzzle. Free Play deals a puzzle from any of the game modes you tick, Feature Hunt deals Feature Hunt puzzles only. */
    featureHunt: { rounds: { min: 1, max: 10, defaultRounds: 5 } },
    freePlay: { rounds: { min: 1, max: 10, defaultRounds: 5 } },
    /* a game of this many rounds or more counts towards the round badges (Round Regular) */
    roundGameMin: 3,

    /* Prompt Pick: the player puts the four prompts of a scenario in order, from strongest to weakest, and checks the order once (there is no second try).
       Every place is worth the same: rankPoints [20, 20, 20, 20] (one number per TRUE rank, data/prompts.json: rank 1 is the strongest). A prompt earns its full points when the
       player put it in exactly its true position, halfCredit (half) of them when it is one position away, and nothing otherwise. A round is the rounded sum, so at most 80 points
       (more than a Scenario Match round, less than a Feature Hunt puzzle's 100). A round is solved when the strongest prompt is first AND no more than maxWrong (2) prompts are out
       of their exact place; otherwise it is a miss: it still earns its points, but it is not collected, it goes to Brush Up and a Daily Challenge on it is a miss that still keeps the streak.
       FD.prompts.score() does the sum and the solved rule, and FD.prompts.maxPoints(rounds) is the most a game of that many rounds can earn. A game of perfectMinRounds
       or more rounds where every round's order is exactly right earns perfectBonusPerRound XP a round (perfectBadgeRounds: the Prompt Pro badge).
       rounds: how many rounds a game has (the player chooses on the setup screen). Every point is XP, one for one, like every other mode. */
    promptPick: { rounds: { min: 1, max: 10, defaultRounds: 5 }, rankPoints: [20, 20, 20, 20], halfCredit: 0.5, maxWrong: 2, perfectMinRounds: 3, perfectBonusPerRound: 10, perfectBadgeRounds: 5 },
    /* Scenario Match: how many rounds a game has (the player chooses on the setup screen), the points for finding the best of the four options on the 1st, 2nd and 3rd
       pick (maxTries picks, then the answer is shown and the puzzle goes to Brush Up), and a bonus for a perfect game (every pick right first time, with at least
       perfectMinRounds rounds). Every point is XP, one for one, like every other mode. The points are kept small because a round here is much quicker than a Feature Hunt puzzle. */
    scenarioMatch: { rounds: { min: 1, max: 10, defaultRounds: 5 }, points: [50, 30, 10], maxTries: 3, perfectMinRounds: 3, perfectBonusPerRound: 10, perfectBadgeRounds: 5 },

    /* The Knowledge Check-in (the engine is js/67-assess.js, the screens js/98-view-assess.js and the questions js/67-assess-bank.js). It places the player on the Learning Pathway: a stage from 0 to 4,
       which are the five learning pathways in order (FD.lib.stages; nothing here names them). Nothing is typed, and nothing says whether an answer was right. It is worth `xp` XP, once a month, and the
       game offers it again on the first weekday of each month (a popup the player can put off without any penalty).
       The questions about the player come first, and only the ones that tell something new are asked (see the flow in js/67-assess.js):
       - the FIRST check-in asks which Copilot experiences they have used (seven groups, like "Word, PowerPoint or Excel", that between them cover the five learning pathways, plus "I haven't used Copilot yet"),
         and only a player who ticks "I haven't used Copilot yet" is then asked how they use Copilot at the moment (`self`: two answers, none or a few times), because the experiences already say it for everyone
         else; then what they can use at work (`access`: one short screen, everything ticked to start with, which hides what they cannot use from their games and progress: FD.access in js/21-access.js), then what they
         want most from Copilot (goals: never more than `maxOffered` are shown, and ONLY the first check-in asks it: the goals chosen then are kept for every later one).
       - a LATER check-in never asks how they use Copilot, what they can use or what they want: it is a test of the pathway the player is on and whether they are ready for the next. It asks only which new
         experiences they have tried (everything ticked before stays ticked, in grey and locked, and "Nothing new for now" is a valid answer; a group ticked before can be picked for another look through the box
         under the list), or, when every group was ticked before, "Do you want to relook at any specific Copilot experiences again?"; a player who has finished every learning pathway is asked instead
         "Do you want to look back at any Copilot learning pathways?" (each pathway is a choice) and gets the harder questions of the bank. Then the questions.
       Their work is never asked: it is the types of work on their profile.
       Those answers set a ceiling, the "cap". An experience has a `gate`, the stage it is evidence of having done (0 for Copilot Chat, 1 for Copilot in Outlook, Teams and the apps, 2 for research, analysis and
       ready-made agents, 3 for building agents, 4 for connecting and extending them), and a player can be placed one stage past the highest gate they have shown, so with no experience at all they stay at stage 0.
       Each `self` answer has a `cap` of its own; when it is asked it replaces the experiences' cap. Correct answers can never lift a player above the cap. A LATER check-in always allows the stage after the
       player's own (so passing the questions of their own pathway shows they are ready for the next), and more when the new experiences they tick show it.
       Whoever cannot move (the cap is where they already are) is asked no scenario about the stages. Everyone else is on a ladder: a stage is tested with a few questions from the bank that are about
       that stage, and passed or failed, and the player is placed one stage past the highest stage they pass, never past the cap. The first check-in starts a stage below the cap and moves up or down; a later
       one starts a stage below the player's own (so that a pathway they have already passed that now goes wrong gets a "Touch up" pack) and moves up. THE STAGE NEVER GOES DOWN: what is saved is the better of
       the player's earlier stage and the result. Whoever's work switches on the IT, admin and security pathway is also asked a few scenarios about it (whatever the cap), which never changes the stage, and
       its level never goes down either. Everything is worked out again from the list of answers, so a half-finished check-in can resume.
       What comes out is the stage, the "why" (only from what was asked), and the packs under "Made for you" (one to four, made from the gaps the answers showed; a "Touch up" pack for a pathway already passed
       whose questions went wrong, or a "Look back" pack for the pathways chosen, counts as one of the four). */
    assessment: {
      xp: 300,
      maxGoals: 3,
      /* the most goals the question shows (so it fits a screen without scrolling): see `goals` below for which ones */
      maxOffered: 8,
      /* a stage is tested with `min` to `max` questions: passed when their average is at least `pass`, failed when it is under `fail`, and in between one more question settles it (passed at `settle`).
         `limit` is the most scenarios in a check-in, and `it` the most about the IT, admin and security pathway (asked only of someone whose work switches it on). `back` is how many questions a pathway chosen
         to look back at gets (asked after the rest, never changes the stage) */
      ladder: { min: 2, max: 3, pass: 0.75, fail: 0.3, settle: 0.6, limit: 12, it: 3, back: 2 },
      /* the questions that are not scenarios (`expNew` is what a later check-in asks in place of `exp`: nothing has to be ticked, and a group ticked in an earlier check-in can be picked again to ask for another
         look at it; `hintFresh` is its hint when there was nothing to tick last time. `expAgain` is asked instead once every group has been ticked in earlier check-ins, so nothing new is left to tick.
         `expPaths` is asked of a player who has finished every learning pathway: the options are the pathways themselves. `selfFirst` is the hint of `self` in a first check-in, where it is only asked of someone
         who has not used Copilot yet. `access` is asked in the FIRST check-in only: what they can use at work, everything ticked to start with, from the options of FD.access (`none` is the "not sure" choice that ticks everything, and `error`
         is shown when nothing is ticked). `goals` is asked in the FIRST check-in only, with nothing ticked) */
      ask: {
        exp: { q: 'Which Copilot experiences have you used?', hint: 'Tick everything you\u2019ve tried, even once. Each choice covers a few things that go together.' },
        expPaths: { q: 'Do you want to look back at any Copilot learning pathways?', hint: 'Tick any pathway you would like another look at, or choose none.' },
        expNew: { q: 'Which new Copilot experiences have you tried since your last check-in?', hint: 'Tick anything new you\u2019ve tried. What you ticked before stays ticked, in grey. Or choose nothing new. To ask for another look at something you\u2019ve tried before, use the box under the list.', hintFresh: 'Tick anything new you\u2019ve tried. Or choose nothing new.' },
        expAgain: { q: 'Do you want to relook at any specific Copilot experiences again?', hint: 'Tick anything you would like another look at, or choose none.' },
        expLook: { box: 'I\u2019d like another look at something I\u2019ve already tried', which: 'Which ones would you like another look at?', none: 'Choose which ones you\u2019d like another look at, or untick the box.' },
        self: { q: 'Which best describes how you use Copilot at the moment?', hint: 'Choose the one that fits best. It is fine to say you have not used it much yet.' },
        access: { q: 'What can you use at work?', hint: 'Untick anything you cannot use at work. Anything unticked is hidden from your games and progress. You can change this any time in the Feature Library.', none: 'I\u2019m not sure, show me everything', error: 'Tick at least one, or choose I\u2019m not sure.' },
        goals: { q: 'What do you want most from Copilot?', hint: 'Choose up to 3, or skip this one.' }
      },
      /* the choice that stands for no experience (on its own), worded for the first check-in, for a later one (a valid answer: nothing has to be ticked), and for the ones that have nothing new left to tick (`again`) or look back at pathways (`paths`) */
      none: { first: 'I haven\u2019t used Copilot yet', later: 'Nothing new for now', again: 'No, nothing for now', paths: 'No, nothing for now' },
      /* the small labels in a later check-in: `done` on a group ticked in an earlier check-in (it stays ticked, in grey, and cannot be changed; `doneSr` completes it for a screen reader), and `again` on a group
         ticked for another look (the only label there is when nothing new is left to tick: it appears once ticked, in the same place and size on every group, so the box does not change). A new tick has no label. */
      tags: { done: 'Already ticked', doneSr: ' in an earlier check-in', again: 'Look at this again' },
      /* The Copilot experiences, in GROUPS of things that go together, in this order: seven groups, so that with the choice above the question never has more than 8 options, and between them they cover all five
         learning pathways (Copilot Chat; Outlook or Teams, and Word, PowerPoint or Excel; Researcher or Analyst; Cowork; building agents; connecting and extending them), instead of leaning on the first two.
         `gate` is what the group is evidence of (see above). `feats` are the features of the library that ticking it shows the player has met, and `also` the features close to it that it does not prove
         (the packs count those as half met: still worth a look, but after the ones with nothing ticked near them), which is how the packs tell what the player has not met. `say` is a short phrase for the name,
         for when the name itself does not read in the middle of a sentence (the "why" lists them, like "You've tried Copilot Chat, Researcher or Analyst and building agents").
         The saved check-in keeps the ID of every group ticked (ids are never reused), and so a group counts as ticked in an earlier check-in when its id was saved.
         Two kinds of entry are never offered as a choice:
         - `legacy` ones, the experiences of the earlier list (1.8.10 and before): a saved check-in that ticked one keeps its tick, its gate and its features, and a group counts as ticked when a legacy entry
           that goes `into` it was ticked (Word counts for both Word, PowerPoint or Excel and Outlook or Teams; every other legacy entry for the one group it belonged to);
         - `look` ones, one for each learning pathway (and the IT, admin and security one), which are the choices of "Do you want to look back at any Copilot learning pathways?", the question of a player who has
           finished every pathway. Choosing one saves its id among the experiences (and in `again`) and asks for another look at that pathway's features and questions.
         The IT, admin and security pathway has no experiences here: it is measured by its own scenario questions. */
      exp: [
        { id: 'chat', name: 'Copilot Chat', blurb: 'Ask, draft and think things through, on the web, in the app or on your phone', gate: 0,
          feats: ['copilot-chat', 'copilot-app', 'copilot-app-windows', 'copilot-key', 'copilot-in-edge', 'copilot-mobile-app', 'copilot-prompt-gallery'],
          also: ['copilot-pages', 'copilot-create', 'copilot-search', 'copilot-memory', 'copilot-voice', 'copilot-vision', 'hey-copilot', 'copilot-plus-pc', 'click-to-do', 'windows-recall'] },
        { id: 'comms', name: 'Outlook or Teams', say: 'Copilot in Outlook or Teams', blurb: 'Email, chats and meetings: catch up, draft and reply', gate: 1,
          feats: ['copilot-in-outlook', 'outlook-summary-by-copilot', 'outlook-coaching-by-copilot', 'outlook-prioritize-my-inbox', 'copilot-in-teams-meetings', 'teams-meeting-recap'],
          also: ['copilot-in-teams-chats-channels', 'copilot-in-teams-phone', 'teams-rooms-intelligent-speaker', 'interpreter', 'intelligent-recap', 'copilot-without-transcript', 'intelligent-call-delegation'] },
        { id: 'docs', name: 'Word, PowerPoint or Excel', say: 'Copilot in Word, PowerPoint or Excel', blurb: 'Create, summarise and make sense of information', gate: 1,
          feats: ['copilot-in-word', 'copilot-in-powerpoint', 'copilot-in-excel'],
          also: ['copilot-in-onenote', 'copilot-in-loop', 'copilot-in-onedrive', 'copilot-in-sharepoint', 'copilot-in-forms', 'copilot-in-whiteboard'] },
        { id: 'researcher', name: 'Researcher or Analyst', blurb: 'Microsoft\u2019s ready-made agents for deep research and data analysis', gate: 2,
          feats: ['researcher', 'analyst'],
          also: ['copilot-notebooks', 'think-deeper', 'agent-mode-office-agent', 'powerpoint-narrative-builder'] },
        { id: 'cowork', name: 'Cowork or ready-made agents', say: 'Cowork and ready-made agents', blurb: 'Hand multi-step workflows to Copilot, across your apps', gate: 2,
          feats: ['copilot-cowork'],
          also: ['agent-store', 'facilitator', 'planner-agent', 'channel-agent-teams', 'teams-phone-agent', 'employee-self-service-agent', 'copilot-actions', 'autopilot-scout', 'computer-use'] },
        { id: 'agent-builder', name: 'Agent Builder or Copilot Studio', say: 'building agents', blurb: 'Build your own agents: describe them, add knowledge, test and share', gate: 3,
          feats: ['agent-builder', 'declarative-agents', 'copilot-studio-knowledge-sources', 'copilot-studio'],
          also: ['custom-engine-agents', 'multi-agent-orchestration', 'copilot-tuning', 'copilot-studio-github-copilot-harness', 'agent-flows', 'autonomous-agents-triggers'] },
        { id: 'extend', name: 'Connectors, MCP or agent flows', say: 'connecting Copilot to your tools', blurb: 'Connect Copilot to your data and tools, or automate with flows', gate: 4,
          feats: ['copilot-connectors', 'mcp-support', 'agent-flows', 'autonomous-agents-triggers', 'm365-copilot-apis', 'm365-agents-toolkit', 'm365-agents-sdk'],
          also: ['custom-engine-agents', 'multi-agent-orchestration', 'copilot-tuning', 'copilot-studio-github-copilot-harness', 'work-iq', 'microsoft-iq'] },
        /* legacy (never offered): the earlier list, see above */
        { id: 'word', legacy: true, into: ['docs', 'comms'], name: 'Copilot in Word or Outlook', blurb: '', gate: 1,
          feats: ['copilot-in-word', 'copilot-in-outlook', 'outlook-summary-by-copilot', 'outlook-coaching-by-copilot', 'outlook-prioritize-my-inbox'],
          also: ['copilot-in-onenote', 'copilot-in-loop', 'copilot-in-onedrive', 'copilot-in-sharepoint', 'copilot-in-forms', 'copilot-in-whiteboard'] },
        { id: 'excel', legacy: true, into: ['docs'], name: 'Copilot in Excel', blurb: '', gate: 1, feats: ['copilot-in-excel'], also: [] },
        { id: 'powerpoint', legacy: true, into: ['docs'], name: 'Copilot in PowerPoint', blurb: '', gate: 1, feats: ['copilot-in-powerpoint'], also: [] },
        { id: 'teams-meet', legacy: true, into: ['comms'], name: 'Copilot in Teams meetings and recaps', blurb: '', gate: 1,
          feats: ['copilot-in-teams-meetings', 'teams-meeting-recap'],
          also: ['copilot-in-teams-chats-channels', 'copilot-in-teams-phone', 'teams-rooms-intelligent-speaker', 'interpreter', 'intelligent-recap', 'copilot-without-transcript', 'intelligent-call-delegation'] },
        /* look back (never offered as a group): the learning pathways, named by the pathway itself */
        { id: 'look-foundations', look: 'foundations', name: '', blurb: '', gate: null, feats: [], also: [] },
        { id: 'look-everyday', look: 'everyday', name: '', blurb: '', gate: null, feats: [], also: [] },
        { id: 'look-power', look: 'power', name: '', blurb: '', gate: null, feats: [], also: [] },
        { id: 'look-agents', look: 'agents', name: '', blurb: '', gate: null, feats: [], also: [] },
        { id: 'look-studio', look: 'studio', name: '', blurb: '', gate: null, feats: [], also: [] },
        { id: 'look-it', look: 'it', name: '', blurb: '', gate: null, feats: [], also: [] }
      ],
      /* where an experience that an earlier version of the check-in listed went: a saved check-in that ticked one of these keeps the tick, on the experience that replaced it (the nearest gate, so the stage still counts).
         An experience that is not here and not above (the IT ones, which are no longer asked) is let go. */
      moved: {
        'chat-web': 'chat', 'chat-app': 'chat', windows: 'chat', edge: 'chat', mobile: 'chat', gallery: 'chat', pages: 'chat', create: 'chat', search: 'chat', memory: 'chat', voice: 'chat', pc: 'chat',
        outlook: 'word', onenote: 'word', loop: 'word', files: 'word', forms: 'word',
        'teams-chat': 'teams-meet', recap: 'teams-meet', calls: 'teams-meet', 'meet-adv': 'teams-meet',
        analyst: 'researcher', notebooks: 'researcher', think: 'researcher', edit: 'researcher', 'agent-store': 'cowork', 'agents-in': 'cowork', autopilot: 'cowork',
        studio: 'agent-builder', flows: 'extend', connect: 'extend', procode: 'extend', multi: 'agent-builder'
      },
      /* How they use Copilot at the moment: only the two low ends are offered now. Asked only in a FIRST check-in, of a player who ticked only "I haven't used Copilot yet" (a later check-in never asks it:
         it tests the pathway the player is on). Nothing is chosen when it opens.
         `cap` is the highest stage the answer allows (a ceiling: the ladder still decides the stage). `start` is the stage the questions begin at. `skip` skips every scenario about the stages (they would
         not know how to answer them).
         `legacy` answers were offered by earlier versions (the three higher answers of 1.8.12, s3 to s5, and the five of before, a to e) and are never offered now: they are still valid in a saved check-in, and
         `into` is the answer they read as (s3 to s5 and b to e: s2, the nearest one still asked; a: s1). Their `cap` and `start` stay so a saved check-in reads as it always did. */
      self: [
        { id: 's1', name: 'I haven\u2019t really used Copilot yet', cap: 0, start: 0, skip: true },
        { id: 's2', name: 'I\u2019ve tried Copilot a few times, mostly asking it questions', cap: 1, start: 0 },
        { id: 's3', name: 'I use Copilot Chat regularly for everyday tasks like drafting, summarising and rewriting', cap: 2, start: 1, legacy: true, into: 's2' },
        { id: 's4', name: 'I use Copilot inside Word, Outlook, Teams or Excel as part of my day', cap: 3, start: 1, legacy: true, into: 's2' },
        { id: 's5', name: 'I\u2019m starting to build on Copilot, with my own prompts, saved prompts or simple agents', cap: 4, start: 2, legacy: true, into: 's2' },
        { id: 'a', name: 'I\u2019m just getting started', cap: 0, start: 0, skip: true, legacy: true, into: 's1' },
        { id: 'b', name: 'I mostly use Copilot Chat for questions and quick drafts', cap: 1, start: 0, legacy: true, into: 's2' },
        { id: 'c', name: 'I use Copilot in my Microsoft 365 apps and meetings', cap: 2, start: 1, legacy: true, into: 's2' },
        { id: 'd', name: 'I use Copilot for deeper research, analysis and multi-step work', cap: 3, start: 2, legacy: true, into: 's2' },
        { id: 'e', name: 'I build, manage or automate agents with Copilot', cap: 4, start: 2, legacy: true, into: 's2' }
      ],
      /* what they want most. `paths` are the learning pathways it points at (the packs weigh them), `sk` the skills (see below) the check-in leans towards when picking questions, `min` and `max` the caps
         it is offered between (so nobody just starting out is offered agents), and `work` the types of work it is always offered to. A goal is worded as an imperative that starts with a verb, because the
         "why" reads it back as "you most want to ..." (my and our become your).
         The question shows at most `maxOffered` of them (see goalsFor in js/67-assess.js): first the goals the player's work always offers, then the others that fit their cap, best fit first (the middle of the
         goal's own window of caps, and how much its pathways matter in their work), the same goals every time for the same player at the same cap. The list is short on purpose, so a goal that overlapped another was
         folded into it: `movedGoals` says where a goal that an earlier version offered went (a saved check-in that chose it keeps the tick on the goal that replaced it). */
      goals: [
        { id: 'basics', name: 'Feel confident and get better answers', paths: ['foundations', 'everyday', 'power'], sk: ['prompt', 'check', 'limits', 'safe'] },
        { id: 'time', name: 'Save time on writing and email', paths: ['everyday', 'foundations'], sk: ['apps', 'prompt'] },
        { id: 'meetings', name: 'Get more from meetings and teamwork', paths: ['everyday', 'power'], sk: ['meet'] },
        { id: 'data', name: 'Make sense of documents, data and research', paths: ['everyday', 'power'], sk: ['research', 'apps'] },
        { id: 'mobile', name: 'Use Copilot on the go, by voice or on my phone', paths: ['foundations', 'power'], sk: ['choose'] },
        { id: 'workflows', name: 'Hand multi-step jobs to Copilot and agents', paths: ['agents', 'power'], sk: ['agents', 'reason'], min: 2 },
        { id: 'agents', name: 'Build my own agents', paths: ['agents', 'studio'], sk: ['build', 'agents'], min: 2, work: ['build'] },
        { id: 'extend', name: 'Connect Copilot to our data and tools', paths: ['studio', 'agents'], sk: ['extend', 'build'], min: 3, work: ['build', 'it'] },
        { id: 'adopt', name: 'Help my team get the most from Copilot', paths: ['foundations', 'it'], sk: ['choose', 'safe'], work: ['lead', 'champion', 'it'] },
        { id: 'secure', name: 'Keep Copilot safe and well governed', paths: ['it'], sk: ['gov', 'safe'], work: ['it'] }
      ],
      movedGoals: { prompts: 'basics' },
      /* what each skill is called in the "why" (a question is tagged with one in the bank) */
      skills: {
        prompt: 'writing prompts',
        check: 'checking what Copilot gives you',
        limits: 'knowing what Copilot can see and do',
        safe: 'using Copilot safely with work information',
        choose: 'picking the right Copilot experience for a job',
        apps: 'using Copilot inside your Microsoft 365 apps',
        meet: 'getting more from meetings',
        research: 'research and analysis',
        reason: 'deeper reasoning',
        create: 'creating and refining content',
        agents: 'using agents',
        build: 'building agents',
        extend: 'connecting Copilot to your data and tools',
        gov: 'managing and securing Copilot'
      },
      /* what is missing when the experiences are what holds the player back (the cap is the stage on the same line as the sentence), for the "why" */
      capNote: [
        'You haven\u2019t used Copilot Chat yet',
        'You haven\u2019t used Copilot in Outlook, Teams or the Microsoft 365 apps yet',
        'You haven\u2019t tried Researcher, Analyst or Cowork yet',
        'You haven\u2019t built an agent yet'
      ],
      /* the topics (the tags on features) that suit the apps the player's work lives in and how technical it is, for the pack made for their work */
      appTopics: { outlook: ['email'], word: ['creation'], ppt: ['creation'], excel: ['data', 'analysis', 'analytics'], teams: ['teams', 'meetings', 'collaboration'], tech: ['builders', 'developers', 'extensibility', 'automation', 'build'], it: ['admin', 'governance', 'security'] }
    },
    /* What kind of work the player does (chosen after their name on the first welcome, and editable on Your profile). It is the kind of work, never the industry, and a player can choose as many
       as fit. The Knowledge Check-in reads it to pick examples and to build packs; several choices are combined into one description by FD.work.of in js/45-pathway.js (the highest `weights`
       for each learning pathway, the highest `tech`, every app in `apps`). `weights` says how much each learning pathway matters in that work (0 to 1), `tech` how technical it is (0 to 1),
       `apps` which apps it lives in, and `pathway` switches on an optional pathway beside the stages (the IT, admin and security one). */
    work: [
      { id: 'write', name: 'Writing and communicating', blurb: 'Emails, documents, reports and messages', pack: 'Made for writers and communicators', focus: 'writing and communicating', tech: 0.05, apps: ['outlook', 'word'],
        weights: { foundations: 1, everyday: 1, power: 0.6, agents: 0.3, studio: 0.1, it: 0 } },
      { id: 'present', name: 'Presenting and persuading', blurb: 'Pitches, slides, proposals and campaigns', pack: 'Made for presenters', focus: 'presenting and persuading', tech: 0.1, apps: ['ppt', 'outlook'],
        weights: { foundations: 0.9, everyday: 1, power: 0.7, agents: 0.5, studio: 0.2, it: 0 } },
      { id: 'data', name: 'Working with data and numbers', blurb: 'Spreadsheets, budgets, reports and analysis', pack: 'Made for analysts', focus: 'analysis and reporting', tech: 0.25, apps: ['excel'],
        weights: { foundations: 0.8, everyday: 1, power: 0.9, agents: 0.5, studio: 0.4, it: 0.1 } },
      { id: 'research', name: 'Researching and advising', blurb: 'Reading, finding facts and giving advice', pack: 'Made for researchers and advisers', focus: 'research and advice', tech: 0.1, apps: ['word', 'outlook'],
        weights: { foundations: 0.9, everyday: 0.9, power: 0.8, agents: 0.4, studio: 0.1, it: 0.1 } },
      { id: 'lead', name: 'Leading people and projects', blurb: 'Planning, running meetings and keeping work moving', pack: 'Made for team leads', focus: 'leading a team', tech: 0.15, apps: ['teams', 'outlook'],
        weights: { foundations: 0.9, everyday: 1, power: 0.7, agents: 0.5, studio: 0.1, it: 0 } },
      { id: 'support', name: 'Supporting, teaching or caring for people', blurb: 'Customers, students, patients and colleagues', pack: 'Made for people-focused work', focus: 'supporting people', tech: 0.1, apps: ['teams', 'outlook', 'word'],
        weights: { foundations: 1, everyday: 0.9, power: 0.5, agents: 0.3, studio: 0.1, it: 0.1 } },
      { id: 'field', name: 'Hands-on or on-the-move work', blurb: 'On the floor, in the field or away from a desk', pack: 'Made for frontline work', focus: 'frontline work', tech: 0.05, apps: ['teams'],
        weights: { foundations: 1, everyday: 0.6, power: 0.3, agents: 0.3, studio: 0, it: 0 } },
      { id: 'build', name: 'Building solutions', blurb: 'Creating agents, apps, automations and code', pack: 'Made for builders', focus: 'building agents and solutions', tech: 0.9, apps: ['word', 'teams'],
        weights: { foundations: 0.4, everyday: 0.4, power: 0.5, agents: 1, studio: 1, it: 0.4 } },
      { id: 'it', name: 'Managing and securing technology', blurb: 'IT, security, admin and governance', pack: 'Made for IT and security', focus: 'IT, security and administration', tech: 0.55, apps: ['teams', 'outlook'], pathway: 'it',
        weights: { foundations: 0.6, everyday: 0.5, power: 0.5, agents: 0.7, studio: 0.6, it: 1 } },
      { id: 'champion', name: 'Helping others use Copilot', blurb: 'Training, coaching and driving adoption', pack: 'Made for champions', focus: 'helping others adopt Copilot', tech: 0.2, apps: ['teams', 'word', 'ppt'],
        weights: { foundations: 1, everyday: 0.8, power: 0.7, agents: 0.6, studio: 0.3, it: 0.3 } }
    ],

    /* Locks for new players (turned off by the test page). Play opens once the player has attempted their first Daily Challenge (on a weekend, when there is no Daily, and for anyone who has already
       played, it is open); the Feature Library and the Leaderboard open once the player has finished `unlockPuzzles` puzzles. */
    gates: { enabled: true, unlockPuzzles: 5 },
    /* Microsoft sign-in (see the README, "Microsoft sign-in"). Everything needed is public, so it is safe to keep here.
       Leave clientId empty and the game is guest-only, exactly as before. */
    auth: {
      /* the Application (client) ID of the app you registered in Microsoft Entra ID */
      clientId: '',
      /* who may sign in: 'organizations' (work or school accounts), 'common' (those and personal Microsoft accounts),
         'consumers' (personal only), or your own tenant id / domain to let only your people in */
      tenant: 'organizations',
      /* leave empty to use https://login.microsoftonline.com/<tenant>; set it for a national cloud or a test identity provider */
      authority: '',
      /* where Microsoft sends people back to. Empty = this page's own address, and that address must be registered on the app as a "Single-page application" redirect URI */
      redirectUri: '',
      /* true = people sign in before they can play. It is a friendly gate for a team site, not security (the game runs in the browser) */
      required: false,
      /* 'short' shows "Alex R." (friendlier on a big screen); 'full' shows the whole name */
      nameStyle: 'short'
    },

    /* Optional shared leaderboard (see README). Leave endpoint empty for a device-only leaderboard. */
    leaderboard: { endpoint: '' }
  };
})();
