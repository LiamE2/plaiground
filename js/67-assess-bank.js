/* PLAIGROUND · Knowledge Check-in: the question bank (the engine is js/67-assess.js, the screens js/98-view-assess.js, the setup `assessment` in js/05-config.js).
   Every question is about Copilot itself: what a Copilot experience does, which one fits a job, how to ask Copilot well, what it can and cannot see or do, agents, Copilot Studio, and managing
   Copilot. They are told as small scenarios, and the options are alike in length and style, so the best one cannot be picked out by its shape. Nothing here tells the player what was right while they answer
   (the result screen has a review, which shows it afterwards). A question may carry an optional `why` (one plain sentence on why the best answer is best), which the review shows; none has one yet, so the
   review gives only what the Feature Library already says about the best feature on a "which feature" question.
   A question has the pathway it tests, `st`: a stage 0 to 4 (the learning pathways in order: Foundations, Everyday, Power User, Agents, Studio) or 'it' (Governance & Security). The engine tests the
   player's own stage first and then the ones above, so what matters is that a question really belongs to its stage. `sk` is the skill it shows (named in `assessment.skills` in the config) and
   `f` the features of the library it is about, which the packs made for the player use when it is missed.
   The options are in the order written here and are shuffled on screen (seeded by the check-in). Each is worth `s`: 1 is the best answer, 0.5 is a fair answer that is not the best, 0 is a miss.
   A question that asks "which Copilot experience fits" lists library features; the option text is the feature's own name (see the engine), so it can never drift from the Feature Library.
   A "choose all that apply" question marks the options that are right with `ok`.
   The last questions are a harder tier (`hard: true`, built with H(...)): the same stages, but two or three of the choices seem to fit and one is clearly better, never more technical. They are asked only of a player who has finished every learning pathway (the engine leaves them out for everyone else), and each pathway has at least two (Foundations 3, Everyday 3, Power User 4, Agents 4, Studio 3, Governance & Security 3). */
(function () {
  'use strict';
  const FD = (window.FD = window.FD || {});

  /* Q(id, stage, skill, text, [[option, mark], ...], features): one choice */
  const Q = (id, st, sk, q, o, f) => ({ id, st, sk, q, kind: 'single', o: o.map((x) => ({ t: x[0], s: x[1] })), f: f || [] });
  /* M(id, stage, skill, text, [[option, right], ...], features): choose all that apply */
  const M = (id, st, sk, q, o, f) => ({ id, st, sk, q, kind: 'multi', o: o.map((x) => ({ t: x[0], ok: !!x[1] })), f: f || [] });
  /* W(id, stage, skill, the job, the feature that fits best, [[another feature, mark], ...]): which Copilot experience fits */
  const W = (id, st, sk, q, best, others) => ({ id, st, sk, q, kind: 'single', feat: best, o: [{ f: best, s: 1 }].concat(others.map((x) => ({ f: x[0], s: x[1] }))), f: [best] });
  /* H(question): the harder tier (`hard: true`), asked only of a player who has finished every learning pathway (see js/67-assess.js). The same three builders make them. */
  const H = (q) => Object.assign(q, { hard: true });

  FD.assessBank = [
    /* ------------------------------ stage 0 · Copilot Foundations ------------------------------ */
    Q('f-draft', 0, 'prompt', 'You need a short note telling your team that Friday\u2019s workshop has moved to Monday. You open Copilot Chat. Which first prompt is most likely to give you something you can send?', [
      ['Write a friendly two-line note saying the Friday workshop moved to Monday at 10am, and ask for replies if people can\u2019t come.', 1],
      ['Write a note to my team about the workshop change. Make it friendly, professional and not too long, and let them know it has been moved.', 0.5],
      ['Draft a team announcement about the workshop, and use whatever you already know about our calendar and our usual style to fill in what has changed.', 0],
      ['Write a thorough announcement about the workshop that covers everything my team could possibly want to know about the change.', 0]
    ], ['copilot-chat', 'copilot-prompt-gallery']),
    Q('f-audience', 0, 'prompt', 'You have attached a 20-page report and want a version for a busy executive. Which request is likely to get the most useful answer?', [
      ['Summarise the attached report for a busy executive in five bullets of under 20 words each, then add one clear recommended next step.', 1],
            ['Summarise the attached report in a way that an executive would find helpful, and make sure that you keep it short and to the point.', 0.5],
      ['Summarise the attached report in as much detail as you can so that nothing important gets left out of the summary.', 0],
      ['Make the attached report shorter and more professional so that it suits a senior reader better than the original does.', 0]
    ], ['copilot-chat', 'copilot-prompt-gallery']),
    Q('f-follow', 0, 'prompt', 'Copilot\u2019s first answer is close, but the tone is too formal for your team. What\u2019s the most effective next step?', [
      ['Reply in the same chat: \u2018Make it warmer and more casual, and keep it under 100 words.\u2019', 1],
      ['Start a new chat and paste the whole request in again, with the word \u2018casual\u2019 added at the end of it.', 0.5],
      ['Edit the answer by hand, because Copilot can\u2019t change something that it has already written for you.', 0],
      ['Press the thumbs-down button on the answer and then wait for Copilot to try again by itself.', 0]
    ], ['copilot-chat']),
    M('f-better', 0, 'prompt', 'Which of these usually make Copilot\u2019s answer better?', [
      ['Saying who the answer is for, such as a new customer or your manager', true],
      ['Telling Copilot the format and length you want, such as a table or 100 words', true],
      ['Attaching or pointing to the file or notes that Copilot should work from', true],
      ['Typing the whole request in capital letters so that Copilot knows it is urgent', false],
      ['Repeating the same request three times in a row to make Copilot try harder', false]
    ], ['copilot-prompt-gallery', 'copilot-chat']),
    Q('f-gallery', 0, 'prompt', 'You want Copilot to help with a weekly status update, but you\u2019re not sure how to word the request. Where\u2019s a good place to start?', [
      ['Open the Prompt Gallery, pick a status update prompt, then fill in the blanks with your own project details.', 1],
      ['Ask a colleague which prompt they use for status updates and copy it word for word, without changing anything in it.', 0.5],
      ['Type just the word \u2018status\u2019 and let Copilot work out from your calendar and your recent files what it is you meant.', 0],
            ['Wait until you can book a Copilot Academy course on status updates before you try anything on your own at work.', 0]
    ], ['copilot-prompt-gallery']),
    Q('f-check', 0, 'check', 'Copilot Chat summarises a policy for you, and one of the figures looks too high. What should you do before you share it?', [
      ['Check the figure against the policy itself, or the source Copilot links to, and fix any mismatch.', 1],
      ['Ask Copilot whether it is sure about the figure, and go ahead and share the summary if it confirms the number is right.', 0.5],
      ['Share it as it is, because a summary only repeats what\u2019s in the document and can\u2019t get a number wrong.', 0],
      ['Rewrite the summary in your own words so nobody can tell that Copilot helped, and then send it out.', 0]
    ], ['copilot-chat']),
    Q('f-cite', 0, 'check', 'You need to quote a regulation in a client report. Copilot Chat gives you a confident paragraph with no references. What\u2019s the safest way forward?', [
      ['Ask Copilot for its sources, open them to confirm the wording, and cite the original documents, not Copilot.', 1],
      ['Ask Copilot to double-check its own paragraph, and quote it if the second answer matches the first one it gave.', 0.5],
            ['Quote the paragraph and name Copilot as the source, since it states the regulation so clearly and in such detail.', 0],
      ['Leave the regulation out of the report altogether so that there\u2019s nothing in it that needs to be checked.', 0]
    ], ['copilot-chat']),
    Q('f-access', 0, 'limits', 'Copilot Chat answers a question using a planning document that you have never opened. A colleague asks how that\u2019s possible. What\u2019s the most likely explanation?', [
      ['It\u2019s stored somewhere you already have permission to see, so Copilot can draw on it when it answers you.', 1],
      ['Copilot can read every file in the organisation, whether or not you\u2019re allowed to open them yourself.', 0],
      ['Copilot found the document on the public web, because it can\u2019t see anything that\u2019s inside your organisation.', 0],
      ['Copilot copied the document into your account the first time that you mentioned it in a chat.', 0]
    ], ['copilot-chat']),
    Q('f-what', 0, 'limits', 'A teammate says, \u2018Copilot Chat only knows what\u2019s on the internet.\u2019 What\u2019s the best reply?', [
      ['It can use the web, and with a work account it can also use work content you have permission to see.', 1],
            ['That\u2019s right, which is why it can\u2019t help with anything that is stored inside your own organisation or tenant.', 0],
      ['It can use work content too, but only files that you attach to the chat yourself in that conversation.', 0.5],
      ['It only knows what it was trained on, and it never looks anything up on the web or in your own files at all.', 0]
    ], ['copilot-chat']),
    Q('f-safe', 0, 'safe', 'You want Copilot\u2019s help with a customer contract that\u2019s marked confidential. Which approach fits best?', [
      ['Use Copilot with your work account, so that your prompts and files stay under your organisation\u2019s protections.', 1],
      ['Remove the customer\u2019s name and paste the clauses into any free AI chatbot, since the text is then no longer identifiable.', 0],
      ['Use Copilot, but keep the contract text out of your prompt and describe what you need in general terms only, with no names.', 0.5],
      ['Ask Copilot to ignore the confidentiality label so that it can summarise the whole contract for you.', 0]
    ], ['copilot-chat']),
    Q('f-train', 0, 'safe', 'A colleague worries that what they type into Copilot Chat at work will be used to train Microsoft\u2019s AI models. What\u2019s accurate?', [
      ['With a work account, prompts and responses are covered by Enterprise Data Protection and aren\u2019t used to train the models.', 1],
            ['Everything typed into any Copilot is used to train the models, so nobody should type work details into it at all, ever.', 0],
      ['Only prompts that you give a thumbs up to are used for training, so avoid rating any answers about work.', 0],
      ['It depends on your device: prompts typed on a phone are used for training, but ones from a laptop aren\u2019t.', 0]
    ], ['copilot-chat']),
    Q('f-vs-word', 0, 'apps', 'What\u2019s the main difference between asking Copilot Chat a question and asking Copilot inside Word?', [
      ['Chat answers in a conversation from the web and your work content, while Word\u2019s Copilot works on the document you have open.', 1],
            ['Chat is for quick questions, while Word\u2019s Copilot is only for changing fonts, margins, styles and other formatting.', 0.5],
            ['Word\u2019s Copilot is a different AI that can\u2019t see any of your files, while Chat can see everything in the organisation.', 0],
      ['There\u2019s no real difference, because both are the same assistant in a different spot and do the same things.', 0]
    ], ['copilot-chat', 'copilot-in-word']),
    W('f-edge', 0, 'choose', 'You\u2019re reading a long article in your browser and want the main points before a meeting.', 'copilot-in-edge', [['copilot-chat', 0.5], ['copilot-key', 0], ['copilot-prompt-gallery', 0]]),
    W('f-mobile', 0, 'choose', 'You\u2019re walking between sites and want to talk an idea through hands free, then show Copilot a photo of a whiteboard.', 'copilot-mobile-app', [['copilot-chat', 0.5], ['copilot-app-windows', 0], ['copilot-in-edge', 0]]),

    /* ------------------------------ stage 1 · Everyday Copilot ------------------------------ */
    Q('e-word', 1, 'apps', 'You have last year\u2019s proposal and need a new one for a different client. In Word, what\u2019s the smartest way to use Copilot?', [
      ['Ask Copilot to draft a new proposal from last year\u2019s file, then tell it which details and figures to change.', 1],
      ['Open last year\u2019s file and ask Copilot to rewrite it one paragraph at a time, starting from the top of it.', 0.5],
            ['Ask Copilot to write a proposal from a one-line description alone, then correct the client details by hand afterwards.', 0],
      ['Paste last year\u2019s proposal into a web chatbot and ask it to swap in the new client\u2019s name for the old one.', 0]
    ], ['copilot-in-word']),
    Q('e-thread', 1, 'apps', 'A 60-message email thread landed while you were away. You need to know where it stands and send a reply. Which approach works best in Outlook?', [
      ['Use Summary by Copilot at the top of the thread, check the emails it cites, then ask Copilot to draft a reply.', 1],
            ['Ask Copilot to draft a reply straight away, and only read through the thread yourself if the draft doesn\u2019t look right.', 0.5],
            ['Forward the whole thread to a colleague and ask them to tell you what the main points are before you write a reply.', 0],
      ['Scroll to the first email and ask Copilot to summarise it, because it can\u2019t read a whole thread at once.', 0]
    ], ['copilot-in-outlook', 'outlook-summary-by-copilot']),
    Q('e-recap', 1, 'meet', 'You missed a 45-minute Teams meeting that was recorded and transcribed. What\u2019s the quickest way to catch up and find your own tasks?', [
      ['Open the recap in the meeting chat to read the AI notes and tasks, then ask Copilot about anything unclear.', 1],
      ['Ask a few attendees for a spoken summary, then read through the meeting chat to fill in any gaps that remain.', 0.5],
            ['Look in the calendar invite, where Copilot adds its summary a few minutes before each meeting starts or ends.', 0],
      ['Wait for the organiser to send minutes, because Copilot can\u2019t summarise a meeting you didn\u2019t attend.', 0]
    ], ['teams-meeting-recap', 'copilot-in-teams-meetings']),
    Q('e-late', 1, 'meet', 'You join a Teams meeting 20 minutes late. Transcription is on, and you want to catch up without interrupting anyone. What do you do?', [
      ['Ask Copilot in the meeting what you\u2019ve missed so far, as the answer is private to you and disturbs nobody else.', 1],
      ['Read the live captions from the beginning, then ask the organiser to fill in whatever you still don\u2019t follow.', 0.5],
      ['Wait for the recap, because Copilot can only summarise a meeting once it has finished and been saved.', 0],
      ['Ask the organiser to pause so that Copilot can read its summary out to the whole room before you carry on.', 0]
    ], ['copilot-in-teams-meetings']),
    Q('e-excel', 1, 'apps', 'Your sales workbook has a messy table. You want Copilot\u2019s help in Excel, but you want to see its plan before it changes anything. What do you choose?', [
      ['Plan mode, so that Copilot lays out the steps it intends to take before it touches your sheet at all.', 1],
      ['Chat mode, so that Copilot only analyses the data, and then you make any changes to the sheet yourself.', 0.5],
      ['Edit mode, so that you can watch Copilot make the changes on the sheet itself and undo them afterwards.', 0],
      ['Turn on Think Deeper, which makes Copilot show you a plan before every single change that it makes in Excel.', 0]
    ], ['copilot-in-excel']),
    Q('e-slides', 1, 'apps', 'You have a 12-page Word report and a meeting in an hour. You need a short presentation of its main points. What\u2019s the best way to start?', [
      ['In PowerPoint, ask Copilot to create a presentation from the Word file, then review and tidy the slides.', 1],
      ['Ask Copilot Chat to list the main points, then build each slide by hand in PowerPoint from that list.', 0.5],
      ['Ask Copilot to build a deck from just the report\u2019s title, then check the slides against the report afterwards.', 0],
      ['Copy the whole report onto a single slide and ask Copilot to shorten the text until it fits on the slide.', 0]
    ], ['copilot-in-powerpoint']),
    W('e-pages', 1, 'create', 'Copilot Chat has just written a comparison table that\u2019s nearly right. You want to keep improving it with two colleagues, and not lose it in the chat.', 'copilot-pages', [['copilot-in-loop', 0.5], ['copilot-in-onenote', 0], ['copilot-create', 0]]),
    Q('e-teams', 1, 'apps', 'A busy Teams channel has 200 new messages, and you need to know what was decided and who owns what. What\u2019s the best approach?', [
      ['Ask Copilot in the channel for decisions and action items, then use the links back to check them.', 1],
      ['Scroll through the channel yourself, then ask Copilot to tidy your own notes into a short list of bullets.', 0.5],
      ['Search the channel for the word \u2018decision\u2019 and rely on whichever message comes up first as the answer.', 0],
      ['Ask Copilot to post a summary to the channel every Friday on its own, so that nobody has to ask it again.', 0]
    ], ['copilot-in-teams-chats-channels']),
    W('e-create', 1, 'create', 'You need a simple poster for a team event, and you have no design skills.', 'copilot-create', [['copilot-in-powerpoint', 0.5], ['copilot-in-whiteboard', 0], ['copilot-in-forms', 0]]),
    M('e-coach', 1, 'apps', 'You\u2019re about to send a firm email to a customer who is already frustrated. What can Copilot in Outlook do for you before you hit send?', [
      ['Review your draft and suggest changes to tone and clarity, which you can apply one by one or all at once', true],
      ['Rewrite your draft in a calmer tone when you ask it to, so you can compare its version with your own', true],
      ['Summarise a long email thread, so you are sure what the customer has already said before you reply', true],
      ['Hold the email until your manager has approved the wording, then send it for you once they have', false],
      ['Send the email at the moment the customer is most likely to be calm, by working out their mood from past replies', false]
    ], ['outlook-coaching-by-copilot', 'outlook-summary-by-copilot']),
    Q('e-priority', 1, 'apps', 'Your inbox has 150 unread messages and only a few of them matter. How does Prioritize My Inbox decide what\u2019s important?', [
      ['From the topics, keywords and people you tell Copilot matter, marking new mail high, normal or low.', 1],
            ['From how quickly you usually reply to each sender and how often you open their messages, with nothing to set up.', 0],
            ['From the red exclamation mark that senders add when they flag their own message as important to them.', 0],
      ['From which folders you move messages into, which Copilot picks up over about a week of use.', 0]
    ], ['outlook-prioritize-my-inbox']),
    Q('e-label', 1, 'safe', 'You ask Copilot in Word to draft from a file that carries a Confidential sensitivity label. Which statement is true?', [
      ['Copilot respects the label and your permissions, so it can use the file only if you\u2019re allowed to open it.', 1],
            ['Copilot ignores labels, because they only control who can open the file, and not what Copilot reads from it.', 0],
            ['Copilot refuses every labelled file, so you have to remove the label first before it can help you with the file at all.', 0],
            ['Copilot can use the file if you have access, but you\u2019ll need to add the label to the new draft yourself afterwards.', 0.5]
    ], ['copilot-in-word']),
    W('e-compare', 1, 'choose', 'You have three supplier quotes saved in OneDrive and want a quick comparison of the prices and terms.', 'copilot-in-onedrive', [['copilot-chat', 1], ['copilot-in-forms', 0], ['copilot-in-whiteboard', 0]]),
    Q('e-onenote', 1, 'apps', 'You want Copilot in OneNote to turn one section of your workshop notes into action items, not the whole notebook. What do you do?', [
      ['Open that section or page, or select the text, so that Copilot works on just what you point it at.', 1],
      ['Ask Copilot to turn the notebook into action items and tell it to ignore anything that isn\u2019t about the workshop.', 0.5],
      ['Delete the other sections first, because Copilot can only read an entire notebook at a time, never one page.', 0],
      ['Copy the section into Copilot Chat, because OneNote has no Copilot of its own to work on your notes.', 0]
    ], ['copilot-in-onenote']),

    /* ------------------------------ stage 2 · Copilot Power User ------------------------------ */
    Q('p-market', 2, 'research', 'You have an afternoon to get on top of a new market. The material is spread across SharePoint files, old emails and public websites. Which approach suits?', [
      ['Ask Researcher for a report with a clear scope and the format you want, then check the sources it cites.', 1],
      ['Ask Copilot Chat a series of short questions and stitch the answers together into one document by yourself.', 0.5],
            ['Ask Copilot Chat for a quick overview and paste it straight into your report as the finished market section.', 0],
      ['Ask Analyst, since it\u2019s the agent designed for questions that need web pages and emails as its sources.', 0]
    ], ['researcher']),
    Q('p-tickets', 2, 'research', 'You\u2019ve exported 8,000 support tickets to a CSV and want monthly trends with a chart. What\u2019s the best way to start?', [
      ['Attach the CSV to Analyst and ask for the monthly trend, as it shows the steps and Python it ran so you can check them.', 1],
            ['Open the CSV in Excel and ask Copilot in Excel to build a chart of the number of tickets raised in each month.', 0.5],
            ['Paste the first few hundred rows into Copilot Chat and ask it to work out the likely trend for the rest of them.', 0],
      ['Ask Researcher to find the trend, because it searches every file you have access to for patterns.', 0]
    ], ['analyst', 'copilot-in-excel']),
    Q('p-think', 2, 'reason', 'Which request would benefit most from Think Deeper?', [
      ['Weighing two supplier bids against cost, delivery risk and contract terms, then recommending one.', 1],
      ['Checking a long contract clause by clause to see where it conflicts with our own company policies.', 0.5],
      ['Rewriting a paragraph of your weekly update so that it sounds a little friendlier and is a bit shorter.', 0],
      ['Finding the planning spreadsheet that you saved somewhere in your documents folder yesterday afternoon.', 0]
    ], ['think-deeper']),
    Q('p-notebook', 2, 'research', 'You\u2019re starting a six-month project. You want Copilot to answer only from your project documents, meeting notes and a few web links. What do you set up?', [
      ['A Copilot Notebook, with those items added as references, so you can ask questions and draft from them.', 1],
            ['One long Copilot Chat conversation, attaching each document as you need it and asking questions as you go along.', 0.5],
            ['Copilot Memory, so that it remembers all of your project files and uses them in every answer from now on.', 0],
      ['A Researcher report each week, since Researcher only searches the sources that you have listed for it.', 0]
    ], ['copilot-notebooks']),
    Q('p-memory', 2, 'limits', 'Copilot keeps suggesting a very formal tone, and you\u2019d rather it wrote more casually. A colleague says you can tell it once. What\u2019s the best advice?', [
      ['Tell Copilot your preferred tone so it saves it to Memory, and review or edit what it remembers in Settings.', 1],
      ['Add the tone to every prompt you write, because Copilot can\u2019t carry any preferences from one chat to the next.', 0.5],
      ['Ask your admin to retrain the model on all of your sent emails so that it picks up your style automatically.', 0],
      ['Delete your chat history each week, which resets Copilot\u2019s tone for good until you next change it.', 0]
    ], ['copilot-memory']),
    Q('p-research-prompt', 2, 'prompt', 'You ask Researcher for \u2018a report about our competitors\u2019 and get something generic. How do you improve the request?', [
      ['Name the competitors, the questions to answer, the time frame and the audience, and the format you want.', 1],
            ['Attach last year\u2019s competitor report and ask for \u2018something similar\u2019, so that it can copy the layout and headings.', 0.5],
      ['Ask for a longer report, so that there is more material to choose from when you edit it down later on.', 0],
      ['Run the same request again word for word until a better version eventually comes back from Researcher.', 0]
    ], ['researcher']),
    Q('p-chart', 2, 'check', 'Analyst returns a chart showing that sales doubled in March. It looks too good to be true. What do you do?', [
      ['Open its steps and the Python it ran, check the filters and columns used, and rerun the numbers if needed.', 1],
            ['Ask Analyst the same question again and see whether the second chart matches the first one that it made for you.', 0.5],
            ['Trust the chart, because the answer came from running real code, and code can\u2019t make a mistake with your data.', 0],
      ['Ask Copilot Chat to confirm it, since Chat can see the same data and will give an independent view.', 0]
    ], ['analyst']),
    Q('p-edit', 2, 'apps', 'You have a 20-slide deck that needs a consistent tone and shorter text throughout, and you want to review each change. What\u2019s the best approach?', [
      ['Use Edit with Copilot in PowerPoint to change the open deck in one go, then review what it changed.', 1],
      ['Ask Copilot to rewrite one slide at a time, and copy each new version across by hand into your deck.', 0.5],
      ['Ask Copilot Chat to write a brand new deck on the same topic and use that in place of the old one for the meeting.', 0],
      ['Ask Copilot to turn the deck into a Word document first, since text is easier for Copilot to edit there.', 0]
    ], ['agent-mode-office-agent']),
    W('p-interpreter', 2, 'meet', 'Your team is meeting a supplier overseas, and half the people on the call speak a different language.', 'interpreter', [['copilot-in-teams-meetings', 0.5], ['copilot-without-transcript', 0], ['copilot-in-teams-phone', 0]]),
    Q('p-vision', 2, 'limits', 'A teammate shares their screen with Copilot Vision and asks it to fill in a long web form. What happens?', [
      ['Vision explains what it sees and guides your teammate step by step, though they still click and type themselves.', 1],
            ['Vision fills in the form on its own, since it can see every field on the screen that your teammate has shared.', 0],
            ['Vision fills in the fields it\u2019s sure about, then asks your teammate to complete the ones that are left over.', 0],
      ['Vision only works on Copilot+ PCs, so it won\u2019t be able to see the shared screen at all.', 0]
    ], ['copilot-vision']),
    W('p-search', 2, 'choose', 'You can\u2019t remember where a pricing sheet was shared: in an email, a Teams chat or a SharePoint folder.', 'copilot-search', [['copilot-chat', 0.5], ['copilot-in-onedrive', 0], ['copilot-in-outlook', 0]]),
    Q('p-transcript', 2, 'meet', 'A manager is running a sensitive HR meeting. They don\u2019t want a recording or a transcript saved, but they still want Copilot\u2019s help with notes. What can they do?', [
      ['Set Copilot to work only during the meeting, so people can use it live without a recording or transcript.', 1],
            ['Record and transcribe the meeting as normal, then delete both files once Copilot has made its notes for you.', 0.5],
            ['Nothing: Copilot can only help in a meeting if a transcript is being saved somewhere while the meeting runs.', 0],
      ['Turn on live captions, since Copilot builds its notes from the captions alone and stores nothing.', 0]
    ], ['copilot-without-transcript']),
    Q('p-recall', 2, 'safe', 'A colleague wants to turn on Windows Recall on a Copilot+ PC and asks whether it sends their screen history to Microsoft. What\u2019s accurate?', [
      ['It\u2019s opt-in and keeps encrypted snapshots on the device, and Windows Hello must verify you before you can search.', 1],
            ['It\u2019s switched on for everyone by default, but the snapshots never leave the PC, so there is nothing to change.', 0.5],
            ['Snapshots are stored in the cloud so that you can search your timeline from any device you sign in to later.', 0],
      ['It\u2019s opt-in, but anyone who uses the PC can search your snapshots once the screen is unlocked.', 0]
    ], ['windows-recall', 'copilot-plus-pc']),
    M('p-analyst', 2, 'research', 'Which of these are good jobs for Analyst?', [
      ['Spotting outliers in an exported CSV and showing the steps it took to find them', true],
      ['Turning a spreadsheet of monthly sales into charts and a short written summary', true],
      ['Comparing two quarters of figures in a file and explaining what has changed', true],
      ['Finding the Teams chat where a decision was made last month and who agreed to it', false],
      ['Drafting a client proposal in your company\u2019s house style from last year\u2019s file', false]
    ], ['analyst']),

    /* ------------------------------ stage 3 · Agents & Advanced AI ------------------------------ */
    Q('a-when', 3, 'agents', 'Which of these jobs is the best candidate for an agent, rather than asking Copilot Chat each time?', [
      ['Answering the same expense and leave questions from one set of policy documents, for lots of people, every week.', 1],
            ['Summarising a different long report each time you receive one, just for yourself and a few close colleagues at work.', 0.5],
            ['Rewriting one awkward email so that it sounds warmer and clearer before you send it on to a client of yours.', 0],
            ['Brainstorming a few names for a one-off team event that you\u2019re organising for next month, with two colleagues.', 0]
    ], ['agent-builder', 'agent-store']),
    Q('a-store', 3, 'agents', 'You want to add an agent from the Agent Store, but the one you found isn\u2019t available to you at work. What\u2019s the most likely reason?', [
      ['Your admin decides which agents are approved, blocked or removed, so it may not be allowed in your organisation.', 1],
      ['It needs a different licence from the one you have, so check what your Copilot plan includes before asking your admin.', 0.5],
            ['Agents only appear in the store once you have used Copilot every working day for thirty days in a row.', 0],
            ['Only the person who built an agent can add it to Copilot, so you would need to ask them to do it for you.', 0]
    ], ['agent-store']),
    Q('a-cowork', 3, 'agents', 'You ask Copilot Cowork to organise a customer visit: book the meeting, email the attendees and draft an agenda. What should you expect?', [
      ['It plans the steps and does the work across your apps, pausing for your approval before sensitive actions.', 1],
      ['It drafts everything and then leaves all of the booking and sending for you to do by hand yourself.', 0.5],
      ['It sends everything straight away, because you asked it to organise the visit and it never needs to check.', 0],
      ['It can only answer questions about the visit, because Cowork can\u2019t take any action in Microsoft 365.', 0]
    ], ['copilot-cowork']),
    Q('a-test', 3, 'build', 'You\u2019ve built an agent in Agent Builder for your team\u2019s onboarding questions. What should you do before you share it?', [
      ['Test it with real questions, including ones it should decline, and refine its instructions as you go.', 1],
      ['Share it with a small group first and wait for their feedback to tell you what needs to be fixed.', 0.5],
      ['Add as many knowledge sources as you can, because more content always makes an agent\u2019s answers better.', 0],
            ['Publish it to everyone straight away and fix any problems as people report them to you over the first week.', 0]
    ], ['agent-builder']),
    Q('a-scope', 3, 'build', 'An agent you built keeps answering questions that are outside its job. What\u2019s the best fix?', [
      ['Tighten its instructions: say what it\u2019s for, what to decline, and that it must answer only from its knowledge sources.', 1],
            ['Ask everybody who uses it to begin each chat with \u2018stay on topic\u2019, which helps to keep it on track for them.', 0.5],
            ['Add more documents to its knowledge, so that it has plenty to say about every topic that people might ask about.', 0],
      ['Give the agent a longer and more specific name so that people only ask it about its own subject.', 0]
    ], ['agent-builder']),
    Q('a-access', 3, 'limits', 'Your agent uses a SharePoint site as its knowledge. A user who can\u2019t open that site asks a question that the site could answer. What happens?', [
      ['The agent can\u2019t use that content for this user, so it answers from other sources, or says that it doesn\u2019t know.', 1],
      ['The agent answers anyway, because it uses its maker\u2019s access to the site and not the access of the user.', 0],
            ['The agent asks the user to request access first, and answers once the site owner has approved that request.', 0],
      ['The agent answers but leaves out the file names, so the content is protected well enough to share.', 0]
    ], ['copilot-studio-knowledge-sources', 'agent-builder']),
    W('a-facilitator', 3, 'agents', 'Your weekly project meeting overruns, and it often ends without clear notes or actions.', 'facilitator', [['copilot-in-teams-meetings', 0.5], ['teams-meeting-recap', 0.5], ['planner-agent', 0]]),
    W('a-planner', 3, 'agents', 'A project lead wants to assign tasks in their Planner plan to an agent that drafts the work for review and writes the weekly status report from the plan.', 'planner-agent', [['channel-agent-teams', 0.5], ['copilot-cowork', 0.5], ['teams-phone-agent', 0]]),
    W('a-computer', 3, 'agents', 'Staff re-key invoice data every day into a legacy finance system that has no API and no connector.', 'computer-use', [['agent-flows', 0.5], ['copilot-connectors', 0], ['mcp-support', 0]]),
    M('a-instr', 3, 'build', 'Which of these belong in the instructions for an agent that answers staff questions about HR policy?', [
      ['What the agent is for and who will be asking it questions', true],
      ['What it should decline, such as legal advice or other people\u2019s records', true],
      ['How to word its answers, and when to point people to the HR team', true],
      ['A list of every employee\u2019s name and salary band for it to quote from', false],
      ['A promise that its answers are always correct, so that people trust it', false]
    ], ['agent-builder']),
    Q('a-oversight', 3, 'safe', 'An agent could send replies to customer complaints on its own. What\u2019s a sensible way to start?', [
      ['Have a person approve each reply at first, and let it do more by itself as it proves reliable.', 1],
      ['Let it draft each reply and have a person send it, however well it performs as time goes on.', 0.5],
      ['Let it send replies by itself and read a sample of them at the end of each month.', 0],
      ['Let it send replies by itself, because agents are always tested thoroughly before they are released.', 0]
    ], ['copilot-cowork', 'autopilot-scout']),
    Q('a-sources', 3, 'build', 'Your agent answers from a SharePoint site where half of the pages are out of date. What\u2019s the most useful change?', [
      ['Point the agent at current, approved content only, or tidy the site, since its answers rely on its sources.', 1],
            ['Add a line to its instructions telling it to ignore the old pages, and leave the site exactly as it is for now.', 0.5],
            ['Add the public web as another source too, so that it can check its answers against other sites that it finds.', 0],
      ['Switch to a bigger AI model, since wrong answers mostly come from the model and not from the sources.', 0]
    ], ['copilot-studio-knowledge-sources']),
    Q('a-diff', 3, 'agents', 'How is an agent different from a prompt that you\u2019ve saved in the Prompt Gallery?', [
      ['An agent bundles instructions, knowledge and sometimes actions for anyone to use, while a saved prompt is a single request.', 1],
            ['An agent can run on a schedule or on its own, while a saved prompt always needs a person to press go every time.', 0.5],
            ['A saved prompt can use your work files, but an agent can only use what is on the public web, so it knows less.', 0],
            ['An agent is simply Copilot Chat under a different name, and it only appears inside the Agent Store, never in a chat.', 0]
    ], ['agent-builder', 'declarative-agents']),
    W('a-faq', 3, 'build', 'A team lead wants a simple agent that answers HR questions from the approved policy documents and can be shared with the whole team.', 'agent-builder', [['copilot-studio', 0.5], ['copilot-prompt-gallery', 0], ['copilot-pages', 0]]),

    /* ------------------------------ stage 4 · Copilot Studio & Extensibility ------------------------------ */
    Q('s-trigger', 4, 'extend', 'You want a Copilot Studio agent to start working by itself whenever a new item lands in a SharePoint list. What do you set up?', [
      ['An event trigger on the agent, with generative orchestration turned on, so it starts when an item is created.', 1],
            ['An agent flow with its own trigger, which then calls the agent to handle each new list item as one of its tools.', 0.5],
            ['A scheduled prompt in Copilot Chat that asks the agent to check the list every morning for any new items.', 0],
      ['Instructions telling the agent to keep an eye on the list and speak up as soon as anything new appears.', 0]
    ], ['autonomous-agents-triggers']),
    Q('s-flow', 4, 'build', 'A refund process must follow exactly the same steps every time, with a manager\u2019s approval at one step. How should you build it?', [
      ['As an agent flow with a human approval step, which the agent can then call as a tool when it\u2019s needed.', 1],
      ['As step-by-step instructions in the agent, trusting it to follow the same steps in the same order each time.', 0.5],
      ['As a knowledge source holding the refund policy, and let the agent decide each time how to apply it to a refund.', 0],
      ['As a goal that the agent works out freely each time, because reasoning adapts better than a fixed process.', 0]
    ], ['agent-flows']),
    Q('s-mcp', 4, 'extend', 'Your team already runs an internal service that exposes tools through the Model Context Protocol (MCP). How can a Copilot Studio agent use it?', [
      ['Add the existing MCP server, so that the agent can discover and call the tools that the server exposes.', 1],
      ['Rebuild each tool as a custom connector first, because MCP servers can\u2019t be used directly in Copilot Studio.', 0.5],
      ['Upload the service\u2019s documentation as a knowledge source, and the agent will operate the tools from that.', 0],
      ['Use the Agents SDK instead, since MCP only works with agents that are written entirely in code by developers.', 0]
    ], ['mcp-support']),
    W('s-connector', 4, 'extend', 'Staff want Copilot to answer from a ticketing system and a file share that aren\u2019t part of Microsoft 365, while still respecting each person\u2019s permissions.', 'copilot-connectors', [['mcp-support', 0.5], ['copilot-studio-knowledge-sources', 0.5], ['copilot-tuning', 0]]),
    Q('s-engine', 4, 'build', 'A developer needs full control of the orchestration and wants to use their own models in an agent that appears in Teams and Copilot. What fits best?', [
      ['A custom engine agent, which brings its own orchestration and models into Microsoft 365, Teams and more.', 1],
            ['A pro-code agent built with the Agents SDK, which hosts its own logic and connects to Microsoft 365 and other channels.', 0.5],
      ['A declarative agent with detailed instructions, which runs on Copilot\u2019s own orchestrator and models.', 0],
      ['Agent Builder with a different model picked from its list, which hands you control of the orchestration.', 0]
    ], ['custom-engine-agents', 'declarative-agents']),
    Q('s-sdk', 4, 'build', 'A team wants to build one agent in C# or Python and serve it in Teams, Copilot and on their website, using an AI service of their choice. What fits?', [
      ['The Microsoft 365 Agents SDK, which handles channels, state and sign-in so one agent can serve all three.', 1],
      ['The Agents Toolkit on its own, to build, debug and publish the agent, with the code written for each channel.', 0.5],
      ['Agent Builder, which generates the code for each channel as soon as you describe what the agent should do.', 0],
      ['The Copilot APIs, which host the finished agent in the cloud and connect it to each channel for you.', 0]
    ], ['m365-agents-sdk', 'm365-agents-toolkit']),
    Q('s-multi', 4, 'agents', 'A trip-planning agent needs flights, hotels and expense checks, each handled by a different specialist agent. How should it be built?', [
      ['With multi-agent orchestration, so that a main agent hands each part to a specialist agent and combines all of the results.', 1],
            ['As one agent with a long list of instructions covering every step, so that a single agent handles the lot by itself.', 0.5],
            ['As three separate agents that people switch between by hand, each one finishing its own part before the next one begins.', 0],
      ['As three agents that each start on an event trigger once the one before it has finished its part.', 0]
    ], ['multi-agent-orchestration']),
    W('s-tuning', 4, 'build', 'A law firm wants Copilot to write in its exact house style, learned from thousands of past documents, without the data leaving the Microsoft 365 boundary.', 'copilot-tuning', [['declarative-agents', 0.5], ['copilot-studio-knowledge-sources', 0.5], ['m365-copilot-apis', 0]]),
    W('s-apis', 4, 'extend', 'A developer wants their own web app to use Copilot capabilities, such as grounded retrieval and meeting insights, while respecting each user\u2019s permissions.', 'm365-copilot-apis', [['m365-agents-sdk', 0.5], ['copilot-connectors', 0], ['mcp-support', 0]]),
    Q('s-safe', 4, 'safe', 'Before you publish a Copilot Studio agent that can send emails and update customer records, what\u2019s most important?', [
      ['Limit its permissions to what the job needs, add human approval for risky actions, and test awkward cases.', 1],
            ['Test it thoroughly on typical questions, and add approvals later only if you see problems with it after launch.', 0.5],
            ['Give it admin-level access so that it never gets blocked partway through a task and has to stop and wait for help.', 0],
      ['Let it run in production for a week and read the logs, which will show anything that was wrong.', 0]
    ], ['copilot-studio']),

    /* ------------------------------ the Governance & Security pathway (asked only of someone whose work includes managing and securing technology) ------------------------------ */
    Q('i-overshare', 'it', 'gov', 'Copilot shows a colleague a salary spreadsheet that they shouldn\u2019t be able to see. What does this most likely point to?', [
      ['The file was already shared too widely, so Copilot only used what they could open, and the sharing settings need fixing.', 1],
      ['The file needs a sensitivity label and a DLP policy, and once those are in place the permission problem is solved.', 0.5],
      ['Copilot ignores permissions when it searches, so access to the file can\u2019t be controlled from SharePoint.', 0],
      ['Copilot\u2019s index was out of date, and it will stop showing the file once the index has refreshed.', 0]
    ], ['sharepoint-advanced-management', 'data-access-governance-reports', 'site-access-review']),
    W('i-rcd', 'it', 'gov', 'You want a finance site\u2019s content kept out of organisation-wide search and Copilot answers, without changing who can open the files.', 'restricted-content-discovery', [['restricted-access-control', 0.5], ['restricted-sharepoint-search', 0], ['site-access-review', 0]]),
    Q('i-rac', 'it', 'gov', 'A SharePoint site should be open only to members of two security groups, even to someone holding a sharing link. What do you configure?', [
      ['Restricted Access Control on the site, listing the two groups, so everyone else loses access even with a link.', 1],
      ['Restricted Content Discovery on the site, so that its content is hidden from search and Copilot for everyone else.', 0.5],
      ['A Site Access Review that emails the owners, so that they can remove people from the site themselves.', 0],
      ['A sensitivity label on every file in the site, since labels decide who can open the files for everyone.', 0]
    ], ['restricted-access-control']),
    W('i-registry', 'it', 'gov', 'Teams have built agents in Copilot Studio, in Agent Builder and in code. As the admin, where do you get one list of them all in the Microsoft 365 admin center?', 'agent-registry', [['agent-365', 0.5], ['entra-agent-id', 0], ['copilot-dashboard', 0]]),
    Q('i-edp', 'it', 'safe', 'Your legal team asks whether prompts and responses in Copilot Chat are used to train the foundation models. What\u2019s the accurate answer?', [
      ['No: Enterprise Data Protection covers prompts and responses, and they aren\u2019t used to train foundation models.', 1],
            ['Yes, unless every user opts out in their own Copilot settings before they begin using it for work tasks.', 0],
            ['Only for people without a Copilot licence, because Copilot Chat is treated differently from licensed Copilot by Microsoft.', 0],
      ['Only for the prompts that users rate, which are kept and used to train the models after a month.', 0]
    ], ['enterprise-data-protection']),
    W('i-review', 'it', 'gov', 'A governance report shows 40 SharePoint sites that are shared very widely, and you can\u2019t review each one yourself.', 'site-access-review', [['restricted-content-discovery', 0.5], ['data-access-governance-reports', 0.5], ['copilot-usage-reports', 0]]),
    Q('i-purview', 'it', 'gov', 'Compliance wants labels, DLP and audit to cover what people ask Copilot and what it answers. Which is the right way to get that?', [
      ['Use Microsoft Purview, whose labels, DLP, audit and retention extend to Copilot prompts and responses.', 1],
      ['Turn on Enterprise Data Protection, which replaces the need for labels and DLP with its own policies.', 0.5],
      ['Use the Copilot usage report in the admin center, which lists every prompt and response for review.', 0],
      ['Ask each user to mark sensitive prompts by hand, since Copilot has no way to apply protections itself.', 0]
    ], ['purview-for-copilot']),
    M('i-prep', 'it', 'gov', 'Which of these help reduce oversharing before a Copilot rollout?', [
      ['Reviewing widely shared sites with the Data Access Governance reports', true],
      ['Asking site owners to review who has access with Site Access Review', true],
      ['Hiding the most sensitive sites from search and Copilot with Restricted Content Discovery', true],
      ['Switching off Copilot\u2019s permission checks while the review is under way', false],
      ['Moving every file into one big shared site so that there\u2019s a single place to manage', false]
    ], ['data-access-governance-reports', 'site-access-review', 'restricted-content-discovery']),
    W('i-adoption', 'it', 'gov', 'Leadership asks whether Copilot is being adopted, what impact it has had and how people feel about it.', 'copilot-dashboard', [['copilot-usage-reports', 0.5], ['purview-for-copilot', 0], ['agent-registry', 0]]),
    Q('i-semantic', 'it', 'limits', 'A security lead worries that Copilot\u2019s semantic index lets it find documents that a person couldn\u2019t otherwise open. What\u2019s accurate?', [
      ['It helps Copilot find content by meaning and intent, but only surfaces what the person can already access.', 1],
      ['It finds content by meaning and intent, but only after admins switch it on for each site by hand.', 0.5],
      ['It builds a separate copy of your content that Copilot can read freely, whatever each person\u2019s permissions are.', 0],
      ['It only matches exact keywords, so it can\u2019t find documents by meaning, and nobody has to review it.', 0]
    ], ['semantic-index']),
    W('i-agent-id', 'it', 'gov', 'Each agent in your organisation should have its own governed identity, built from reusable blueprints, instead of borrowing a person\u2019s account.', 'entra-agent-id', [['agent-registry', 0.5], ['agent-365', 0.5], ['purview-for-copilot', 0]]),

    /* ------------------------------ the harder tier: for a player who has finished every learning pathway. The same stages, but the choices are closer: two or three things seem to fit, and one is clearly better ------------------------------ */
    H(Q('h-f-prompt', 0, 'prompt', 'You want Copilot Chat to help you prepare for a customer renewal call, using the account notes you have attached. Which request is most likely to give you something you can use on the call?', [
      ['Using the attached notes, list the three biggest renewal risks, add one question to ask about each, and keep it to one page.', 1],
      ['Using the attached notes, tell me everything I should know before the renewal call, and make it thorough and well organised.', 0.5],
      ['Prepare me for my renewal call, using whatever you can find about this customer in my files and on the web, and be as helpful as you can.', 0],
      ['Act as the customer and tell me how the renewal call will go, and then explain what I ought to do about it.', 0]
    ], ['copilot-chat', 'copilot-prompt-gallery'])),
    H(W('h-f-academy', 0, 'choose', 'A team lead wants their people to follow structured Copilot learning paths from inside Viva Learning, and to keep them to people who have a Copilot licence.', 'copilot-academy', [['copilot-success-kit', 0.5], ['scenario-library', 0], ['copilot-prompt-gallery', 0]])),
    H(W('h-f-scenarios', 0, 'choose', 'A finance manager with no Copilot licence yet wants ideas for how finance teams use Copilot, with a downloadable kit and a day-in-the-life guide.', 'scenario-library', [['copilot-success-kit', 0.5], ['copilot-academy', 0], ['frontier-program', 0]])),
    H(Q('h-e-excel', 1, 'apps', 'You want Copilot in Excel to explain the trend in a sheet, but you don\u2019t want it to change anything in the workbook. Which mode fits best?', [
      ['Chat mode, which only analyses the data and leaves the workbook as it is.', 1],
      ['Plan mode, which shows you a plan before it does anything to the workbook.', 0.5],
      ['Edit mode, which works on the sheet while you watch it happen in front of you.', 0],
      ['Any mode, because Copilot in Excel never changes a sheet unless you save the file.', 0]
    ], ['copilot-in-excel'])),
    H(W('h-e-recap', 1, 'meet', 'You missed a Teams meeting that was recorded and transcribed. You want the recording, transcript, shared files, notes and follow-up tasks together in one place.', 'teams-meeting-recap', [['copilot-in-teams-meetings', 0.5], ['copilot-in-teams-chats-channels', 0], ['copilot-in-teams-phone', 0]])),
    H(W('h-e-whiteboard', 1, 'create', 'Your team has filled a Whiteboard with sticky notes, and you want them grouped into coloured clusters with a heading on each.', 'copilot-in-whiteboard', [['copilot-in-loop', 0.5], ['copilot-pages', 0.5], ['copilot-in-onenote', 0]])),
    H(W('h-p-research', 2, 'research', 'You need an organised, source-cited report on a market you don\u2019t know well, drawing on your files, emails and meetings as well as the web.', 'researcher', [['think-deeper', 0.5], ['copilot-notebooks', 0.5], ['analyst', 0]])),
    H(W('h-p-analyst', 2, 'research', 'A finance analyst has two CSV files and wants Copilot to run Python they can watch, then return charts and tables that answer a question.', 'analyst', [['researcher', 0.5], ['copilot-in-excel', 0.5], ['think-deeper', 0]])),
    H(W('h-p-notebook', 2, 'research', 'For one project, you want Copilot to work only from the chats, files and meetings you have chosen, and to make an audio overview of them.', 'copilot-notebooks', [['researcher', 0.5], ['copilot-search', 0.5], ['copilot-memory', 0]])),
    H(W('h-p-recall', 2, 'choose', 'On a Copilot+ PC, you want to find something you saw on your screen last week by describing what you remember about it.', 'windows-recall', [['click-to-do', 0.5], ['copilot-vision', 0], ['copilot-search', 0]])),
    H(Q('h-p-memory', 2, 'limits', 'You want to ask Copilot about something personal, and you don\u2019t want it to use what it has remembered about you. What\u2019s the best way?', [
      ['Start a temporary chat, which skips Copilot Memory for that conversation.', 1],
      ['Open Settings and delete what it remembered, and then carry on in your usual chat.', 0.5],
      ['Tell Copilot in the chat to forget what it knows, which clears its memory for good.', 0],
      ['Switch to Copilot Search, which never uses anything that it remembered about you.', 0]
    ], ['copilot-memory'])),
    H(W('h-a-channel', 3, 'agents', 'A support team wants their Teams channel to have its own AI expert, drawing on the channel\u2019s messages, files and approved meeting summaries to flag deadlines and draft status reports.', 'channel-agent-teams', [['copilot-in-teams-chats-channels', 0.5], ['facilitator', 0], ['planner-agent', 0]])),
    H(W('h-a-phone', 3, 'agents', 'A company wants a main support number answered by an agent that screens callers, answers from approved sources, books appointments and routes calls, without fixed menus.', 'teams-phone-agent', [['intelligent-call-delegation', 0.5], ['copilot-in-teams-phone', 0], ['employee-self-service-agent', 0]])),
    H(W('h-a-selfservice', 3, 'agents', 'An organisation wants staff to ask about policies, benefits and IT problems in Copilot, and to take actions in systems such as Workday and ServiceNow, from ready-made starters it sets up in Copilot Studio.', 'employee-self-service-agent', [['copilot-studio', 0.5], ['agent-store', 0.5], ['agent-builder', 0]])),
    H(Q('h-a-autopilot', 3, 'agents', 'How is Autopilot different from asking Copilot Cowork to do a one-off job?', [
      ['Autopilot is an always-on teammate with a name, a role and a goal that works in the background, while Cowork carries out an outcome you describe.', 1],
      ['Cowork pauses for your approval before sensitive actions, and Autopilot is still in preview.', 0.5],
      ['They are the same agent, and Autopilot is just the name Cowork goes by when it runs inside Teams.', 0],
      ['Autopilot is the tool you use to build Cowork agents, and it can only be used by developers.', 0]
    ], ['autopilot-scout', 'copilot-cowork'])),
    H(W('h-s-harness', 4, 'build', 'A team wants an agent for reasoning-heavy work: it takes a goal, plans the steps, calls tools across connectors, knowledge and MCP servers, and creates Word, Excel and PDF files, with each task running in a secure sandbox.', 'copilot-studio-github-copilot-harness', [['multi-agent-orchestration', 0.5], ['copilot-studio', 0.5], ['agent-flows', 0]])),
    H(Q('h-s-orchestration', 4, 'agents', 'A main Copilot Studio agent needs to hand some of its work to an agent that another team built on Azure AI Foundry. What fits best?', [
      ['Multi-agent orchestration, where the main agent delegates to other agents, including external ones over A2A or from Foundry.', 1],
      ['MCP support, so the main agent can call the tools and resources that the other team\u2019s agent exposes.', 0.5],
      ['Copilot Tuning, so that the main agent learns what the other team\u2019s agent knows and answers for it.', 0],
      ['An event trigger, so that the other agent starts each time the main agent sends a reply.', 0]
    ], ['multi-agent-orchestration', 'mcp-support'])),
    H(Q('h-s-tuning', 4, 'build', 'Your policies change every week, and an agent\u2019s answers must always follow the latest version. What\u2019s the better approach?', [
      ['Ground the agent in the current policy documents as a knowledge source, so its answers follow the latest files.', 1],
      ['Tune the model again each week on the newest documents, which takes time but can teach it the policies.', 0.5],
      ['Tune the model once with Copilot Tuning, which then keeps itself up to date as each policy changes.', 0],
      ['Write each policy into the agent\u2019s instructions by hand, and rewrite the whole text every week.', 0]
    ], ['copilot-studio-knowledge-sources', 'copilot-tuning'])),
    H(W('h-i-dspm', 'it', 'gov', 'Security wants one view of where sensitive data lives, who can access it and how well it is protected, including the data that Copilot and agents use.', 'dspm-for-ai', [['purview-for-copilot', 0.5], ['data-access-governance-reports', 0.5], ['enterprise-data-protection', 0]])),
    H(Q('h-i-rss', 'it', 'gov', 'A colleague suggests Restricted SharePoint Search to limit Copilot to an approved list of sites. What do you tell them?', [
      ['It is being retired and can\u2019t be newly turned on, so use Restricted Content Discovery to keep sensitive sites out of Copilot.', 1],
      ['Plan for its retirement: it only ever covered an allow list of up to 100 sites, so look for what will replace it.', 0.5],
      ['It is the recommended way now, because Restricted Content Discovery has been retired in its place.', 0],
      ['It fixes oversharing for good, so no other SharePoint controls are needed once it is on.', 0]
    ], ['restricted-sharepoint-search', 'restricted-content-discovery'])),
    H(W('h-i-agent365', 'it', 'gov', 'An admin wants identity, observability, security and compliance controls for every agent in the organisation, however it was built, from one control plane.', 'agent-365', [['agent-registry', 0.5], ['entra-agent-id', 0.5], ['purview-for-copilot', 0]]))
  ];
})();
