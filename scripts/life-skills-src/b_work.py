import sys; sys.path.insert(0, '/home/claude/gen')
from lsgen import *
DOL = lambda u: gov('U.S. Department of Labor - Skills to Pay the Bills', 'https://www.dol.gov/agencies/odep/program-areas/individuals/youth/transition/soft-skills', u)
YW = lambda u: gov('U.S. Department of Labor - YouthRules!', 'https://www.dol.gov/agencies/whd/youthrules', u)

# ---------------- stars on a skill already live
add_stars('work.introduce-yourself', [
  V('remember-names', 'Remember Their Name', '3-5', 'chat.svg', [
    Q("Just met Maya. Best trick to remember her name?", "Say it back right away: 'Nice to meet you, Maya.'", "Trick:", "Say it back right away", ["Hope you remember", "Call her 'hey you'"], "Using it once locks it in."),
    Q("Forgot someone's name a minute later?", "It happens. Say: 'Sorry, tell me your name one more time?'", "Say:", "'Tell me your name one more time?'", ["Avoid them forever", "Guess a random name"], "Asking is better than avoiding."),
  ]),
])

# ---------------- social
K('work.small-talk', 'Small Talk Skills', 'Start, join and leave conversations smoothly', 2, 'Chat bubble', 'Smooth Talker', 'Ask open questions.',
  'Talk try: Start a short conversation with someone new this week using an open question.', [
  V('open-q', 'Open Questions', '3-5', 'chat.svg', [
    Q("Which question keeps a conversation going?", "Open questions need more than yes or no: 'What do you do for fun?'", "Best question:", "'What do you like to do for fun?'", ["'Do you like pizza?'", "'Cold today, huh?'"], "What, how, why questions open up."),
    Q("They say they play soccer. Next?", "Follow up on what they said: 'What position do you play?'", "Follow up with:", "'What position do you play?'", ["Change to your topic", "Check your phone"], "Follow-ups show you're listening."),
  ]),
  V('join', 'Join a Group Conversation', '6-8', 'chat.svg', [
    Q("A group is talking. How do you join?", "Stand nearby, listen, smile, and add to the topic when there's a pause.", "Join by:", "Listening, then adding at a pause", ["Interrupting loudly", "Changing the topic right away"], "Join the flow."),
    Q("Someone new is standing at the edge of your group.", "Turn and include them: 'Hey, we're talking about the game.'", "Include them by:", "Turning toward them and filling them in", ["Ignoring them", "Whispering"], "Be the includer."),
  ]),
  V('exit', 'Exit Politely', '6-8', 'chat.svg', [
    Q("Need to leave a conversation politely?", "Wrap up with something warm: 'Great talking to you, I've got to head out.'", "Say:", "'Great talking to you, I've got to go.'", ["Walk away mid-sentence", "Stare at your phone until they leave"], "End on a nice note."),
    Q("Best timing to exit?", "At a natural pause, not while they're mid-story.", "Exit:", "At a pause", ["Mid-story", "While they're upset"], "Timing is kindness."),
  ]),
], requires=['work.introduce-yourself'], sources=DOL("communication"))

K('work.listening', 'Real Listening', 'Active listening and body language', 2, 'Headset', 'Listener', 'Listen to understand.',
  'Listening test: Next time someone tells you something, summarize it back before you reply.', [
  V('active', 'Active Listening', '3-5', 'chat.svg', [
    T("Show you're listening.", "Face them, nod, don't interrupt, then sum up what they said.", "Order the moves", ["Face them, phone away", "Nod and make eye contact", "Wait until they finish", "Sum up what you heard"]),
    Q("Friend explains a problem. Best reply?", "Sum up first: 'So the group left you out of the project?'", "Best reply:", "'So you felt left out of the group?'", ["'Anyway, guess what happened to me'", "'That's nothing'"], "Understand before answering."),
  ]),
  V('body', 'Body Language + Space', '6-8', 'chat.svg', [
    Q("They lean back and cross their arms when you step closer.", "You might be too close. Give them more space.", "This may mean:", "You're too close", ["They want a hug", "They love it"], "About an arm's length is comfy for most."),
    Q("Arms crossed, looking away, short answers often mean...", "They may be uncomfortable or ready to go.", "Often means:", "Uncomfortable or ready to leave", ["Super excited", "Hungry"], "Check in or wrap up."),
  ]),
], sources=DOL("listening"))

K('work.compliments', 'Compliments + Thanks', 'Give, take and write thank-yous', 1, 'Thank-you card', 'Good Vibes', 'Specific beats generic.',
  'Thank-you note: Write a short handwritten thank-you to a teacher, coach or relative.', [
  V('give-take', 'Give + Accept Compliments', '3-5', 'chat.svg', [
    Q("Which compliment means the most?", "Specific ones: 'Your drawing's shading looks so real.'", "Best compliment:", "'The shading in your drawing looks real.'", ["'Nice.'", "'You're okay I guess.'"], "Specific shows you noticed."),
    Q("Someone compliments you. Best reply?", "Just 'Thank you!' No need to argue or brush it off.", "Reply:", "'Thank you!'", ["'No, it's terrible.'", "Ignore it"], "Accept it like a gift."),
  ]),
  V('thank-you', 'Handwritten Thank-You Note', '3-5', 'paper-form.svg', [
    T("Three lines is enough.", "Name the gift or help, say how you'll use it or why it mattered, sign off warmly.", "Order the note", ["Dear [name],", "Thank you for [the specific thing]", "How you'll use it or why it mattered", "Sign off with your name"]),
    Q("When should you send it?", "Within about a week, while it still feels fresh.", "Send within:", "About a week", ["A year", "Never"], "Sooner feels warmer."),
  ]),
])

K('work.boundaries', 'Stand Your Ground', 'Boundaries, speaking up, upstander moves', 2, 'Shield badge', 'Upstander', 'Calm voice, clear words.',
  'Practice line: Practice one calm boundary sentence in the mirror.', [
  V('boundary', 'Set a Friendly Boundary', '3-5', 'chat.svg', [
    Q("A friend keeps grabbing your phone.", "Clear and calm: 'Please don't take my phone. Ask first.'", "Say:", "'Please don't take my phone. Ask first.'", ["Say nothing and stew", "Grab theirs"], "Clear beats angry."),
    Q("They do it again.", "Repeat it, firmer, and walk away if needed.", "Then:", "Repeat it firmer, walk away if needed", ["Give up", "Fight"], "Boundaries need follow-through."),
  ]),
  V('stand-up', 'Stand Up Without Yelling', '6-8', 'chat.svg', [
    Q("Someone cuts in front of you in line.", "Calm and direct: 'Hey, I was next in line.'", "Say:", "'Hey, I was next in line.'", ["Shove them", "Yell insults"], "Steady voice works."),
    Q("Best voice for standing up for yourself?", "Calm, clear, normal volume, standing tall.", "Use:", "Calm, clear voice", ["Screaming", "A whisper"], "Confidence isn't loud."),
  ]),
  V('upstander', 'Stand Up for Someone Else', '6-8', 'chat.svg', [
    Q("Someone's being teased at lunch.", "Safe options: change the subject, invite them over, or get an adult.", "Upstander move:", "Invite them to sit with you", ["Laugh along", "Film it"], "Small moves matter."),
    Q("It looks unsafe to step in.", "Go get an adult right away.", "If unsafe:", "Get an adult", ["Jump in a fight", "Walk away and forget it"], "Getting help counts."),
  ]),
], sources=gov('StopBullying.gov', 'https://www.stopbullying.gov', 'upstander actions'))

K('work.peer-pressure', 'Handle Peer Pressure', 'Three lines that get you out', 2, 'Exit sign', 'Unshakeable', 'No is a full sentence.',
  'Pick your lines: Choose your 3 go-to lines and tell a parent your family code word for "come get me."', [
  V('lines', 'Your 3 Go-To Lines', '6-8', 'chat.svg', [
    Q("Friends dare you to do something dangerous.", "Use a quick line: 'Nah, I'm good.' Then change the subject or leave.", "Quick line:", "'Nah, I'm good.'", ["'Okay, fine.'", "Long nervous speech"], "Short and repeatable."),
    Q("They keep pushing.", "Blame a parent: 'My mom would ground me forever.' Or just leave.", "Backup line:", "'My parents would ground me forever.'", ["Give in", "Cry"], "Use parents as cover."),
    Q("Need to leave but feel stuck?", "Text a family code word so a parent calls or picks you up, no questions.", "Get out with:", "A family code word text", ["Stay anyway", "Walk home alone at night"], "Set the word up today."),
  ]),
])

K('work.feedback', 'Feedback Skills', 'Give it kindly, take it well, share bad news', 3, 'Feedback form', 'Straight Shooter', 'Kind, specific, helpful.',
  'Feedback swap: Ask someone for one thing you could do better on a project, and just say thanks.', [
  V('give', 'Give Constructive Feedback', '6-8', 'chat.svg', [
    Q("Teammate's slides are too wordy.", "Kind and specific: 'The ideas are good. Fewer words per slide would make them pop.'", "Say:", "'Great ideas. Fewer words per slide would pop.'", ["'Your slides are bad.'", "Say nothing and redo them"], "Good point, then one fix."),
    Q("Feedback should be about...", "The work, not the person.", "Focus on:", "The work", ["Their personality", "Their clothes"], "Work can be fixed."),
  ]),
  V('receive', 'Take Criticism Well', '6-8', 'chat.svg', [
    Q("Coach says your form is off. First reaction?", "Listen, say thanks, ask how to fix it.", "React by:", "'Thanks, how should I fix it?'", ["Argue", "Quit"], "Feedback is free coaching."),
    Q("Feedback stings. Why?", "Normal. Take a breath, it's about getting better, not about being bad.", "It stings because:", "You care, and that's normal", ["You're terrible", "They hate you"], "Sting fades, skill stays."),
  ]),
  V('bad-news', 'Share Bad News Honestly', '9-12', 'chat.svg', [
    Q("You broke a friend's borrowed controller.", "Tell them fast, honestly, and offer to fix or replace it.", "Do this:", "Tell them right away and offer to fix it", ["Hide it", "Blame the dog"], "Honest and early beats discovered."),
    T("Bad news formula.", "Say it straight, own your part, offer a fix, listen.", "Order the talk", ["Say it straight", "Own your part", "Offer a fix", "Listen to how they feel"]),
  ]),
], requires=['work.handle-conflict'])

K('work.group-chat', 'Group Chat Pro', 'No drama, disagree respectfully, keep trust', 2, 'Group chat icon', 'Chat Diplomat', 'Pause before you send.',
  'Chat pause: Next time a chat gets heated, wait 10 minutes before replying.', [
  V('drama', 'Calm Group-Chat Drama', '6-8', 'phone-screen.svg', [
    Q("Group chat is turning into an argument.", "Don't pile on. Take it private, or step out until it calms.", "Best move:", "Take it private or step back", ["Add fuel with memes", "Screenshot and spread it"], "Text loses tone.", st='warning'),
    Q("Before sending an angry message...", "Wait 10 minutes and reread it.", "First:", "Wait and reread", ["Send instantly", "Add caps lock"], "Cooled-off you writes better.", st='safe'),
  ]),
  V('disagree', 'Agree to Disagree', '6-8', 'chat.svg', [
    Q("You and a friend disagree about a game. It's getting heated.", "Say: 'We see it differently, and that's okay.'", "Say:", "'We see it differently, that's okay.'", ["'You're dumb.'", "Block them"], "Friendship beats winning."),
    Q("Respectful disagreement means...", "Attack the idea, not the person.", "Respectful means:", "Disagree with ideas, not attack people", ["Insults allowed", "Never disagree"], "Stay curious."),
  ]),
  V('trust', 'Keep a Friend\'s Trust', '6-8', 'chat.svg', [
    Q("A friend tells you a secret.", "Keep it, unless someone could get hurt. Then tell a trusted adult.", "Keep secrets unless:", "Someone could get hurt", ["It's juicy", "Never keep them"], "Safety beats secrets."),
    Q("Others start gossiping about someone.", "Don't join. Change the subject.", "Do this:", "Change the subject", ["Add details", "Forward screenshots"], "Gossip breaks trust."),
  ]),
])

K('work.reliable-friend', 'Reliable Friend', 'Make plans, keep them, no ghosting', 1, 'Calendar', 'Ride or Die', 'Say what you\'ll do. Do it.',
  'Follow-through: Make one plan with a friend this week and confirm it the day before.', [
  V('plans', 'Make Plans + Follow Through', '3-5', 'chat.svg', [
    Q("'We should hang out sometime' never happens. Fix?", "Make it real: day, time, place.", "Make plans with:", "A day, time and place", ["'Sometime maybe'", "Nothing"], "Specific plans happen."),
    Q("You said you'd be there at 3.", "Be there at 3, or text early if something changes.", "Being reliable means:", "Show up on time or text early", ["Show up whenever", "Ghost"], "Reliable people get trusted."),
  ]),
  V('no-ghost', 'Cancel Without Ghosting', '6-8', 'phone-screen.svg', [
    Q("Something came up and you can't make it.", "Text as soon as you know: 'Sorry, can't make it today. Can we do Saturday?'", "Send:", "'Sorry, can't make it. Saturday?'", ["Nothing, just don't show", "Text an hour after"], "Early and honest.", st='message'),
    Q("Ghosting someone usually makes them feel...", "Ignored and confused.", "Ghosting makes people feel:", "Ignored", ["Happy", "Nothing"], "A short text is kinder.", st='safe'),
  ]),
])

K('work.manners', 'Manners That Matter', 'Table manners, being a guest, hosting', 2, 'Cloth napkin', 'Class Act', 'Napkin on lap, phone away.',
  'Host night: Have a friend over and make sure they get a drink, a snack and a say in what you do.', [
  V('table', 'Nice-Restaurant Manners', '6-8', 'plate.svg', [
    Q("Fancy table with lots of forks.", "Start with the outside utensil and work in, one per course.", "Use forks:", "Outside in", ["Inside out", "Any random one"], "Bread plate is on the left.", st='set'),
    Q("Napkin goes...", "On your lap as soon as you sit.", "Napkin:", "On your lap", ["Tucked in your collar", "On the floor"], "Phone away, chew with your mouth closed.", st='fork'),
  ]),
  V('guest', 'Be a Great Guest', '3-5', 'checklist.svg', [
    T("At a friend's house.", "Greet the adults, follow house rules, help clean up, say thank you when you leave.", "Order the guest moves", ["Greet the adults", "Follow the house rules", "Help clean up", "Say thank you when you leave"]),
    Q("Shoes off at the door?", "If that's their house rule, yes. Watch what others do or ask.", "Shoes:", "Follow their house rule", ["Always keep them on", "Put them on the couch"], "Their house, their rules."),
  ]),
  V('host', 'Host Friends', '6-8', 'checklist.svg', [
    Q("Friends arrive. First host move?", "Offer water or a snack and show them where things are.", "First:", "Offer a drink or snack", ["Start gaming alone", "Ignore them"], "Make them comfortable."),
    Q("One friend seems left out.", "Ask what they want to do and include them.", "Do this:", "Include them", ["Ignore it", "Leave them out"], "Good hosts watch everyone."),
  ]),
])

# ---------------- school
K('work.planner', 'Plan Like a Pro', 'Planner, project chunks, smooth mornings', 2, 'Planner', 'Plan Master', 'Write it down the minute you hear it.',
  'Planner week: Write every assignment in a planner or calendar for one week.', [
  V('planner', 'Planner or Calendar', '3-5', 'checklist.svg', [
    Q("When do you write down a homework assignment?", "Right when it's given, before you forget.", "Write it down:", "Right away", ["At bedtime", "Never"], "Your brain is for thinking, not storing."),
    Q("Test next Friday. Put it in your planner as...", "The test date plus study reminders on the days before.", "Add:", "The test plus study days before", ["Just the test day", "Nothing"], "Plan the prep, not just the date."),
  ]),
  V('chunks', 'Chunk a Big Project', '6-8', 'checklist.svg', [
    T("4-week project.", "Week 1 research, week 2 outline, week 3 draft, week 4 polish.", "Order the chunks", ["Week 1: Research", "Week 2: Outline", "Week 3: Draft", "Week 4: Polish and turn in"]),
    Q("Why chunk it?", "Small pieces feel doable and stop the night-before panic.", "Chunking:", "Prevents last-minute panic", ["Makes more work", "Is cheating"], "Small steps, big results."),
  ]),
  V('morning', 'Never-Rushed Mornings', '6-8', 'checklist.svg', [
    Q("Best way to avoid a rushed morning?", "Prep the night before: bag packed, clothes out.", "Prep:", "The night before", ["Nothing", "At 7:58 AM"], "Night-you helps morning-you."),
    T("Morning routine.", "Wake on the first alarm, get dressed, eat breakfast, grab your ready bag.", "Order the morning", ["Up on the first alarm", "Get dressed", "Eat breakfast", "Grab your packed bag"]),
  ]),
])

K('work.focus', 'Focus Mode', 'Pomodoro, a distraction-free spot, the 5-minute start', 2, 'Focus timer', 'Deep Focus', '25 on, 5 off.',
  'Pomodoro try: Do your homework in 25-minute focus blocks with 5-minute breaks tonight.', [
  V('pomodoro', 'Pomodoro Technique', '6-8', 'checklist.svg', [
    Q("The Pomodoro technique is...", "25 minutes of focus, then a 5-minute break. After 4 rounds, a longer break.", "Pomodoro:", "25 min focus, 5 min break", ["5 min focus, 25 min break", "3 hours straight"], "Timers make focus a game."),
    Q("During the 25 minutes, your phone...", "Stays in another room or face-down on silent.", "Phone:", "Away and silent", ["In your hand", "On full volume"], "One notification breaks focus."),
  ]),
  V('spot', 'Distraction-Free Spot', '3-5', 'checklist.svg', [
    Q("Best homework spot?", "Same place every day, good light, supplies ready, TV off.", "Best spot:", "Same quiet spot, TV off", ["In bed with the TV on", "A different spot every day"], "Your brain learns 'this is work time.'"),
    T("Set up before starting.", "Clear the desk, grab supplies, water bottle, phone away.", "Order the setup", ["Clear the desk", "Grab supplies", "Water bottle", "Phone away"]),
  ]),
  V('5-min', 'The 5-Minute Start', '6-8', 'checklist.svg', [
    Q("Can't make yourself start. Try...", "Tell yourself you'll do just 5 minutes. Starting is the hardest part.", "Try:", "Just 5 minutes", ["Wait for motivation", "Start tomorrow"], "Most people keep going after 5."),
    Q("Procrastination usually comes from...", "A task feeling too big or unclear. Make the first step tiny.", "It often comes from:", "The task feeling too big", ["Being lazy forever", "Nothing"], "Shrink the first step."),
  ]),
])

K('work.study-smart', 'Study Smarter', 'Better notes, self-quizzing, energy balance', 3, 'Flashcards', 'Brain Builder', 'Quiz yourself. Don\'t just reread.',
  'Flashcard test: Make 10 flashcards for your next test and quiz yourself twice.', [
  V('notes', 'Cornell Notes', '6-8', 'paper-form.svg', [
    Q("Cornell notes split the page into...", "Notes on the right, key questions on the left, summary at the bottom.", "Cornell layout:", "Notes, questions column, summary", ["One giant paragraph", "Doodles only"], "The questions become a quiz."),
    Q("Copy every word the teacher says?", "No. Write key ideas in your own short words.", "Write:", "Key ideas in your words", ["Every single word", "Nothing"], "Short and clear."),
  ]),
  V('self-quiz', 'Self-Quiz, Don\'t Reread', '6-8', 'checklist.svg', [
    Q("Which study method works better?", "Quizzing yourself with flashcards beats rereading notes over and over.", "Better method:", "Quizzing yourself", ["Rereading 5 times", "Highlighting everything"], "Pulling info out builds memory."),
    Q("When should you review?", "A little over several days beats one long cram.", "Review:", "A bit over several days", ["All at once the night before", "Never"], "Spacing it out sticks."),
  ]),
  V('energy', 'Balance School, Sports, Rest', '9-12', 'checklist.svg', [
    Q("Packed week: school, practice, chores, a big test.", "Plan when each happens, protect sleep, and drop or move what you can.", "Best plan:", "Schedule it all and protect sleep", ["Skip sleep", "Wing it"], "Rest is part of the plan."),
    Q("Feeling burnt out?", "Tell a parent or coach and adjust. Pushing through every time backfires.", "Burnt out:", "Talk to an adult and adjust", ["Push harder alone", "Quit everything"], "Balance beats burnout."),
  ]),
], requires=['work.focus'])

K('work.speak-up-school', 'Speak Up at School', 'Ask clear questions and advocate for yourself', 2, 'Raised hand', 'Self-Advocate', 'Ask early, ask clearly.',
  'Ask one: Ask your teacher one clear question this week about something you\'re stuck on.', [
  V('ask', 'Ask a Clear Question', '3-5', 'chat.svg', [
    Q("Stuck on a math problem. Best question?", "Specific: 'I get step 1, but how do you get from step 2 to step 3?'", "Best question:", "'How do you get from step 2 to step 3?'", ["'I don't get any of it.'", "Say nothing"], "Specific questions get specific help."),
    Q("Afraid it's a dumb question?", "Others probably have the same question. Asking helps everyone.", "Truth:", "Others likely wonder the same thing", ["Questions are bad", "Teachers hate questions"], "Ask early."),
  ]),
  V('advocate', 'Advocate at Meetings', '9-12', 'chat.svg', [
    Q("Meeting with your counselor about a schedule problem.", "Come with what's wrong, what you've tried, and what you're asking for.", "Bring:", "The problem, what you tried, your ask", ["Nothing", "Complaints only"], "Clear asks get answers."),
    Q("Teacher-parent meeting. Your role?", "Speak for yourself: what's working, what's hard, what help you need.", "Your role:", "Share what's hard and what help you need", ["Stay silent", "Blame everyone"], "You know your learning best."),
  ]),
])

K('work.digital-files', 'File Like a Pro', 'Clean folders, smart names, automatic backups', 2, 'Folder icon', 'File Wizard', 'Class, date, what it is.',
  'Folder clean: Make a folder for each class and rename 5 files with clear names.', [
  V('naming', 'Folders + File Names', '6-8', 'checklist.svg', [
    Q("Best file name for an essay?", "Class, what it is, version: 'English - Hero Essay - Final.docx.'", "Best name:", "'English - Hero Essay - Final'", ["'doc1'", "'asdfgh'"], "Future you will thank you."),
    Q("Folders for school?", "One per class, with subfolders if needed.", "Organize by:", "One folder per class", ["Everything on the desktop", "Random"], "Find anything in seconds."),
  ]),
  V('backup', 'Auto-Backup Essays', '6-8', 'checklist.svg', [
    Q("Laptop died with your essay on it.", "Writing in a cloud doc saves automatically, so it's safe.", "Prevent this with:", "Cloud docs that auto-save", ["Hoping", "Saving once at the end"], "Auto-save is your friend."),
    Q("Working offline?", "Save often and copy the file to cloud or a drive when done.", "Offline:", "Save often, back up after", ["Never save", "Save once"], "Two copies, two places."),
  ]),
])

K('work.sources', 'Source Smart', 'Cite right and spot trustworthy sites', 3, 'Citation card', 'Fact Checker', 'Who wrote it? When? Why?',
  'Source check: For your next report, check one website with the who-when-why test.', [
  V('cite', 'Avoid Plagiarism + Cite', '6-8', 'paper-form.svg', [
    Q("Copying sentences from a website into your essay without credit is...", "Plagiarism. Quote and cite it, or put the idea in your own words and still cite it.", "That's:", "Plagiarism", ["Research", "Totally fine"], "Credit the source."),
    Q("Rewording a source's idea?", "Still cite where the idea came from.", "Reworded ideas:", "Still need a citation", ["Don't need credit", "Are yours now"], "Ideas belong to their authors."),
  ]),
  V('trust', 'Is This Site Trustworthy?', '6-8', 'phone-screen.svg', [
    Q("Which source is more trustworthy for a science report?", "A university, government or expert source with an author and date.", "More trustworthy:", "A .gov or university page with an author", ["An anonymous post", "An ad"], "Check who, when, why."),
    Q("A site has no author, no date, and lots of ads.", "Be careful. Look for a better source that backs it up.", "This site:", "Needs a better backup source", ["Is perfect", "Is always true"], "Cross-check facts."),
  ]),
])

K('work.present', 'Present Like a Pro', '3-minute talk, nerves under control', 3, 'Mic', 'Mic Drop', 'Pause, breathe, one friendly face.',
  'Practice run: Rehearse your next presentation out loud 3 times, once in front of family.', [
  V('build', 'Build a 3-Minute Talk', '6-8', 'checklist.svg', [
    T("Simple structure.", "Hook, three main points, a wrap-up line.", "Order the talk", ["Hook to grab attention", "Point 1", "Point 2", "Point 3", "Wrap-up line"]),
    Q("Slides should have...", "Few words and big visuals. You do the talking.", "Slides:", "Few words, big visuals", ["Every word you'll say", "Tiny font"], "Don't read your slides."),
  ]),
  V('nerves', 'Handle Speaking Nerves', '6-8', 'chat.svg', [
    Q("Nervous before speaking. Try...", "Slow breaths, then find one friendly face to talk to.", "Try:", "Breathe and find a friendly face", ["Talk super fast", "Stare at the floor"], "Nerves mean you care."),
    Q("You lose your place mid-talk.", "Pause, breathe, check your notes. A pause feels longer to you than to them.", "Lost your place:", "Pause and check notes", ["Run out", "Panic"], "Pauses are fine."),
  ]),
])

# ---------------- career
K('work.resume-pro', 'Resume Level-Up', 'One page, strong verbs, zero-job experience', 3, 'Resume folder', 'Resume Pro', 'Action verb + result.',
  'Resume draft: Write 3 resume bullets for clubs, sports or volunteering you\'ve done.', [
  V('one-page', 'One-Page Starter Resume', '9-12', 'paper-form.svg', [
    T("Resume sections.", "Contact info, education, experience (clubs, sports, volunteering count), skills.", "Order the sections", ["Name and contact info", "Education", "Experience and activities", "Skills"]),
    Q("No paid jobs yet. What counts as experience?", "Clubs, sports, volunteering, babysitting, school projects.", "Counts as experience:", "Clubs, sports and volunteering", ["Nothing", "Video game levels only"], "Show what you did and learned."),
  ]),
  V('verbs', 'Strong Action Verbs', '9-12', 'paper-form.svg', [
    Q("Which bullet is stronger?", "Start with an action verb and show a result.", "Stronger:", "'Organized a food drive that collected 300 cans'", ["'Was in charge of food drive stuff'", "'Did things'"], "Verb + result."),
    Q("Applying to a pet store. Tailor your bullets to...", "Show skills that job needs: responsibility, animal care, customer help.", "Tailor to:", "Skills that job needs", ["Nothing, one resume fits all", "Random hobbies"], "Match the job post."),
  ]),
  V('brag-sheet', 'Brag Sheet + Folder', '9-12', 'paper-form.svg', [
    FORM("Brag sheet.", "Keep a running list of wins so recommendation letters and resumes are easy.", 'Brag sheet', "Your brag sheet (stays on this device)",
      [('win', 'Win or award', 'Honor roll fall 2026'), ('role', 'Role or project', 'Robotics team captain'), ('impact', 'What it showed', 'Leadership, teamwork')]),
    Q("Certificates and awards go...", "In one folder, paper or digital, so you can find them fast.", "Keep them:", "In one folder", ["Scattered", "Thrown out"], "You'll need them for applications."),
  ]),
], requires=['work.resume-interview'], sources=DOL("resume basics"))

K('work.interview-pro', 'Interview Level-Up', 'Your pitch, STAR answers, day-of prep', 3, 'Interview blazer', 'Interview Ace', 'Research, rehearse, relax.',
  'Mock interview: Ask a parent to give you a 10-minute practice interview.', [
  V('pitch', '"Tell Me About Yourself"', '9-12', 'interview.svg', [
    T("30-second pitch.", "Who you are, what you're good at, why this job.", "Order the pitch", ["Who you are (grade, school)", "A strength with an example", "Why you want this job"], st='talk'),
    Q("Should you tell your whole life story?", "No. Keep it about 30 seconds and related to the job.", "Keep it:", "About 30 seconds, job-related", ["10 minutes", "One word"], "Short and on-topic.", st='talk'),
  ]),
  V('star', 'STAR Answers', '9-12', 'interview.svg', [
    T("STAR method.", "Situation, Task, Action, Result: a mini story that proves a skill.", "Order STAR", ["Situation", "Task", "Action", "Result"], st='talk'),
    Q("'Tell me about a time you solved a problem.' Best answer?", "A real STAR story with a clear result.", "Best answer:", "A real story with what you did and the result", ["'I never have problems.'", "'Um, I don't know.'"], "Prep 3 stories ahead.", st='talk'),
  ]),
  V('day-of', 'Interview Day Prep', '9-12', 'checklist.svg', [
    T("Day of.", "Research the company, dress neat, bring 2 resume copies and a pen, phone silent, arrive 10 minutes early.", "Order the prep", ["Research the company", "Dress neat and clean", "Pack 2 resume copies and a pen", "Phone silent, arrive 10 min early"]),
    Q("What should you know about the company?", "What they do, who they serve, and why you want to work there.", "Know:", "What they do and why you want in", ["Nothing", "The CEO's birthday"], "Their website is a good start."),
  ]),
], requires=['work.resume-interview'], sources=DOL("interview skills"))

K('work.interview-close', 'Close the Interview', 'Smart questions and the follow-up', 3, 'Envelope', 'Closer', 'Ask two. Follow up once.',
  'Question prep: Write 2 smart questions you\'d ask at the end of an interview.', [
  V('questions', 'Ask 2 Smart Questions', '9-12', 'interview.svg', [
    Q("'Do you have any questions for us?' Best reply?", "Ask something that shows interest: 'What does a great first month look like here?'", "Ask:", "'What does a great first month look like?'", ["'Nope.'", "'How soon can I take vacation?'"], "Always have two ready.", st='talk'),
    Q("Another good question?", "'What do you like most about working here?'", "Also good:", "'What do you like most about working here?'", ["'What does this company do?'", "'Can I leave early?'"], "Show curiosity.", st='end'),
  ]),
  V('follow-up', 'Follow Up After a Week', '9-12', 'phone-screen.svg', [
    Q("Haven't heard back in a week.", "Send one short, polite follow-up email.", "Do this:", "One polite follow-up email", ["Call 10 times a day", "Give up instantly"], "Polite persistence.", st='message'),
    Q("What does the follow-up say?", "Thanks again, still interested, happy to answer questions.", "It says:", "Thanks, still interested, happy to help", ["'Why haven't you hired me?'", "Nothing"], "Short and warm.", st='safe'),
  ]),
], requires=['work.interview-pro'])

K('work.on-the-job', 'On the Job', 'Shift swaps, call-outs, initiative, deadlines', 3, 'Name badge', 'MVP Employee', 'Tell early. Step up.',
  'Job talk: Ask an adult what they wish new employees did more often.', [
  V('schedule', 'Shift Swaps + Calling Out', '9-12', 'chat.svg', [
    Q("Need a shift off next week.", "Ask your manager early and offer a solution, like a coworker who can swap.", "Ask:", "Early, with a swap ready", ["Just don't show up", "Text 5 minutes before"], "Solutions get yeses."),
    Q("Sick on a work day.", "Call or message your manager as early as possible, the way your workplace says to.", "Sick? Do this:", "Tell your manager as early as possible", ["Ghost the shift", "Tell a coworker only"], "Follow the call-out policy."),
  ]),
  V('initiative', 'Show Initiative', '9-12', 'chat.svg', [
    Q("Finished your tasks early.", "Ask your manager, 'What else can I help with?'", "Do this:", "Ask what else you can help with", ["Scroll your phone", "Hide in the back"], "Initiative gets noticed."),
    Q("Boss gives feedback on your work.", "Listen, thank them, apply it. It's about the work, not you.", "React:", "Listen, thank, apply it", ["Get defensive", "Quit"], "Feedback is how you grow."),
  ]),
  V('deadline', 'Running Late on a Deadline', '9-12', 'phone-screen.svg', [
    Q("You're going to miss a deadline.", "Tell your boss early, explain why, and give a new realistic date.", "Do this:", "Tell early with a new date", ["Hope they forget", "Wait until it's late"], "Early warnings build trust.", st='message'),
    Q("When should you tell them?", "As soon as you know, not on the due date.", "Tell them:", "As soon as you know", ["After it's due", "Never"], "No surprises.", st='safe'),
  ]),
], requires=['work.first-day'])

K('work.customer', 'Handle Upset Customers', 'Listen, empathize, solve or get help', 3, 'Service bell', 'Calm Under Fire', 'Listen first, fix second.',
  'Practice it: Role-play an upset customer with a parent and use the listen-empathize-solve steps.', [
  V('upset', 'Calm an Upset Customer', '9-12', 'chat.svg', [
    T("Upset customer.", "Listen without interrupting, show you understand, offer a fix, or get a manager.", "Order the steps", ["Listen without interrupting", "Show you understand", "Offer a fix", "Get a manager if needed"]),
    Q("Customer is yelling.", "Stay calm, don't yell back: 'I'm sorry this happened. Let's fix it.'", "Say:", "'I'm sorry this happened. Let's fix it.'", ["'Calm down!'", "Yell back"], "Calm spreads."),
    Q("Customer becomes threatening.", "Step away and get a manager. Your safety comes first.", "If threatening:", "Step away, get a manager", ["Argue", "Handle it alone"], "Safety first."),
  ]),
])

K('work.leave-well', 'Leave a Job Right', 'Two weeks\' notice, recommendations, good impressions', 4, 'Recommendation letter', 'Gracious Exit', 'Leave better than you found it.',
  'Rec request: Draft a polite recommendation request to a teacher or coach.', [
  V('notice', 'Give 2 Weeks\' Notice', '9-12', 'chat.svg', [
    Q("Leaving a job. How much notice?", "Two weeks is standard. Tell your manager in person or by phone first.", "Give:", "2 weeks", ["None", "2 hours"], "Then follow up in writing."),
    Q("Last two weeks at a job?", "Work just as hard, train others if asked, thank people.", "Last two weeks:", "Work hard and thank people", ["Slack off", "Complain"], "People remember how you leave."),
  ]),
  V('rec-letter', 'Ask for a Recommendation', '9-12', 'phone-screen.svg', [
    Q("When should you ask for a recommendation letter?", "At least 2 weeks before it's due. More is better.", "Ask:", "At least 2 weeks early", ["The night before", "After the deadline"], "Give them time to write well."),
    Q("What do you include with the request?", "The deadline, what it's for, and your brag sheet.", "Include:", "Deadline, purpose, brag sheet", ["Nothing", "Demands"], "Make it easy for them."),
  ]),
  V('impression', 'Leave a Lasting Impression', '9-12', 'checklist.svg', [
    Q("Best way to be remembered well at any job?", "Show up on time, be kind, do good work, and thank people.", "Be remembered by:", "Reliability and kindness", ["Being loud", "Doing the minimum"], "References come from this."),
    Q("Last day. Do this:", "Thank your manager and coworkers and ask if you can list them as a reference.", "Last day:", "Thank people, ask about references", ["Leave without a word", "Take supplies"], "Bridges stay open."),
  ]),
], requires=['work.first-day'])

K('work.network', 'Network + Explore Careers', 'Profiles, networking, informational interviews', 4, 'Network map', 'Connector', 'Ask about them first.',
  'Career chat: Ask one adult you know about their job: what they do, what they like, how they got there.', [
  V('ask-people', 'Network by Asking', '9-12', 'chat.svg', [
    Q("Networking really means...", "Getting to know people by asking about their work and staying in touch.", "Networking:", "Asking people about their work", ["Begging for jobs", "Handing out flyers"], "Curiosity is the key."),
    Q("Best opening question?", "'What do you like most about your job?'", "Open with:", "'What do you like most about your job?'", ["'Can you get me hired?'", "'How much do you make?'"], "Interest first."),
  ]),
  V('info-interview', 'Informational Interview', '9-12', 'chat.svg', [
    T("15-minute career chat.", "Ask politely, prepare questions, keep to the time, send a thank-you.", "Order the steps", ["Ask politely for 15 minutes", "Prepare 3-4 questions", "Keep to the time", "Send a thank-you"]),
    Q("Good informational interview question?", "'What does a normal day look like in your job?'", "Ask:", "'What does a normal day look like?'", ["'Give me a job.'", "Nothing"], "Learn, don't sell."),
  ]),
  V('profile', 'Clean Profile or Portfolio', '9-12', 'phone-screen.svg', [
    Q("When ready, a professional profile should have...", "A clear photo, a short summary, and your activities and skills.", "Include:", "Clear photo, summary, skills", ["Party pics", "Nothing"], "Only with parent okay for teens."),
    Q("A portfolio is great for...", "Showing real work: art, code, writing, videos.", "Portfolios show:", "Real work samples", ["Your grades only", "Memes"], "Show, don't just tell."),
  ]),
], requires=['work.pro-email'])

K('work.job-offers', 'Job Offers + Paychecks', 'Compare offers and check your hours', 4, 'Offer letter', 'Offer Expert', 'Pay is one part.',
  'Hours log: Track your work or chore hours for a week and compare to what you were paid.', [
  V('compare', 'Compare Two Offers', '9-12', 'checklist.svg', [
    Q("Job A pays $1 more an hour, but the commute is an hour each way.", "Count the time and gas. Pay, hours, commute, learning and culture all matter.", "Think about:", "Pay plus commute, hours and learning", ["Only the hourly pay", "Only the logo"], "The best offer isn't always the biggest number."),
    Q("Which matters for a first job?", "Learning, a good manager, and a schedule that fits school.", "For a first job:", "Learning and a schedule that fits school", ["Only the uniform", "Nothing"], "First jobs build skills."),
  ]),
  V('hours', 'Track Hours vs Paycheck', '9-12', 'checklist.svg', [
    Q("You worked 20 hours at $13. Gross pay should be...", "20 × $13 = $260 before taxes.", "Gross pay:", "$260", ["$130", "$2,600"], "Check every pay stub."),
    Q("Pay stub shows fewer hours than you worked.", "Bring your own log to your manager or payroll politely.", "Do this:", "Show your log to your manager", ["Ignore it", "Quit loudly"], "Keep your own record."),
  ]),
], requires=['work.first-day'])

K('work.teen-rights', 'Teen Worker Rights', 'Labor rules and speaking up safely', 3, 'Rights card', 'Know Your Rights', 'Unsafe? Speak up.',
  'Rules check: Look up teen work hour rules on YouthRules.gov with a parent.', [
  V('rules', 'Teen Labor Rules', '9-12', 'checklist.svg', [
    Q("Federal law limits work hours for 14- and 15-year-olds...", "Yes, especially on school days, and bans some dangerous jobs for teens under 18.", "Teen work hours:", "Have legal limits", ["Have no limits", "Are up to the boss only"], "Florida has its own rules too."),
    Q("Paid less than minimum wage?", "Most jobs must pay at least minimum wage. Talk to a parent and look it up.", "Below minimum wage:", "Talk to a parent and check the law", ["Accept it", "Keep quiet"], "Know your pay rights."),
  ]),
  V('speak-up', 'Speak Up if Unsafe', '9-12', 'chat.svg', [
    Q("A coworker or boss harasses you or asks you to do something unsafe.", "Say no, tell a parent and another manager or HR. It's not your fault.", "Do this:", "Say no and tell a parent and HR", ["Go along with it", "Keep it secret"], "You have the right to a safe workplace."),
    Q("Write down what happened?", "Yes: date, time, what was said or done, who saw it.", "Keep notes:", "Date, what happened, witnesses", ["No notes", "Post it online first"], "Records help adults help you."),
  ]),
], sources=YW("teen hours, hazardous jobs, minimum wage"))

K('work.goals', 'Set + Crush Goals', '90-day goals and monthly reviews', 2, 'Goal board', 'Goal Getter', 'Small steps, checked monthly.',
  'Goal set: Write one 90-day goal and the first small step you\'ll take this week.', [
  V('90-day', 'A 90-Day Goal', '6-8', 'paper-form.svg', [
    Q("Which goal is easier to reach?", "Specific and measurable: 'Read 6 books by March' beats 'read more.'", "Better goal:", "'Read 6 books by March'", ["'Read more someday'", "'Be the best'"], "Specific + deadline."),
    FORM("Your 90-day goal.", "Write the goal, why it matters, and the first step.", '90-day goal', "Your goal (stays on this device)",
      [('goal', 'Goal', 'Run a mile without stopping'), ('why', 'Why it matters', 'Make the team'), ('step', 'First step', 'Jog 10 minutes 3x this week')]),
  ]),
  V('review', 'Monthly Review, No Guilt', '6-8', 'checklist.svg', [
    Q("Halfway through, you're behind on your goal.", "Adjust the plan without guilt. Smaller steps still move you forward.", "Behind schedule:", "Adjust the plan, keep going", ["Quit", "Beat yourself up"], "Progress beats perfect."),
    T("Monthly check.", "What worked, what didn't, what to change, next step.", "Order the review", ["What worked", "What didn't", "What to change", "Next small step"]),
  ]),
])
print('work written')
