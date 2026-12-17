// PAPT Shortcuts & Slang: special-symbol keyboard shortcuts and a texting / online shorthand dictionary.
// One file for the app (Dictionary tabs, Study Tools) and the relay (tutor's "shorthand" shelf, Boss Fight drills).
// Rules (spec Dec 15 2026): every symbol has Windows AND Mac; every term shown to every child (no grade filter);
// rude terms are explained cleanly and never spell out the swear word.
// Slang row: [term(s) separated by " / ", meaning, category, use, note, example, formal]
//   use: any = fine anywhere | work = fine at work and in school email | chat = friends' chat only | avoid = avoid at school and work
(function (root) {
  const SYMBOLS = [
    // [id, char, name, group, windows alt code ('' = none), mac keys ('' = none on US layout), extra windows tip]
    ['degree', '°', 'Degree', 'Common', '0176', 'Option + Shift + 8'],
    ['copyright', '©', 'Copyright', 'Common', '0169', 'Option + G'],
    ['registered', '®', 'Registered trademark', 'Common', '0174', 'Option + R'],
    ['trademark', '™', 'Trademark', 'Common', '0153', 'Option + 2'],
    ['euro', '€', 'Euro', 'Money', '0128', 'Option + Shift + 2'],
    ['pound', '£', 'British pound', 'Money', '0163', 'Option + 3'],
    ['yen', '¥', 'Japanese yen', 'Money', '0165', 'Option + Y'],
    ['cent', '¢', 'Cent', 'Money', '0162', 'Option + 4'],
    ['plusminus', '±', 'Plus or minus', 'Math', '0177', 'Option + Shift + ='],
    ['times', '×', 'Times (multiply)', 'Math', '0215', ''],
    ['divide', '÷', 'Divided by', 'Math', '0247', 'Option + /'],
    ['notequal', '≠', 'Not equal to', 'Math', '', 'Option + ='],
    ['lte', '≤', 'Less than or equal to', 'Math', '243', 'Option + ,', 'Alt + 243 is an older code with no 0 in front'],
    ['gte', '≥', 'Greater than or equal to', 'Math', '242', 'Option + .', 'Alt + 242 is an older code with no 0 in front'],
    ['bullet', '•', 'Bullet point', 'Writing', '0149', 'Option + 8'],
    ['emdash', '—', 'Em dash (long dash)', 'Writing', '0151', 'Option + Shift + -'],
    ['endash', '–', 'En dash (number ranges, 5–10)', 'Writing', '0150', 'Option + -'],
    ['ellipsis', '…', 'Ellipsis', 'Writing', '0133', 'Option + ;'],
    ['section', '§', 'Section sign', 'Writing', '0167', 'Option + 6'],
    ['pilcrow', '¶', 'Paragraph mark (pilcrow)', 'Writing', '0182', 'Option + 7'],
  ].map(([id, char, name, group, alt, mac, tip]) => ({
    id, char, name, group,
    win: { alt: alt ? 'Alt + ' + alt : '', panel: 'Win + .  (or Win + ;) → Symbols tab', tip: tip || '' },
    mac: { keys: mac || '', viewer: 'Control + Command + Space → search "' + name.split(' (')[0].toLowerCase() + '"' },
  }));

  // Keyboard shortcuts for everyday work (Digital Lingo → Shortcuts). [id, action, group, Windows, Mac, Chromebook]
  const SHORTCUTS = [
    ['copy', 'Copy', 'Basics', 'Ctrl + C', 'Command + C', 'Ctrl + C'],
    ['paste', 'Paste', 'Basics', 'Ctrl + V', 'Command + V', 'Ctrl + V'],
    ['cut', 'Cut', 'Basics', 'Ctrl + X', 'Command + X', 'Ctrl + X'],
    ['undo', 'Undo', 'Basics', 'Ctrl + Z', 'Command + Z', 'Ctrl + Z'],
    ['redo', 'Redo', 'Basics', 'Ctrl + Y', 'Command + Shift + Z', 'Ctrl + Shift + Z'],
    ['selectall', 'Select everything', 'Basics', 'Ctrl + A', 'Command + A', 'Ctrl + A'],
    ['find', 'Find a word on the page', 'Basics', 'Ctrl + F', 'Command + F', 'Ctrl + F'],
    ['save', 'Save', 'Basics', 'Ctrl + S', 'Command + S', 'Ctrl + S'],
    ['print', 'Print', 'Basics', 'Ctrl + P', 'Command + P', 'Ctrl + P'],
    ['bold', 'Bold', 'Typing', 'Ctrl + B', 'Command + B', 'Ctrl + B'],
    ['italic', 'Italic', 'Typing', 'Ctrl + I', 'Command + I', 'Ctrl + I'],
    ['underline', 'Underline', 'Typing', 'Ctrl + U', 'Command + U', 'Ctrl + U'],
    ['delword', 'Delete a whole word', 'Typing', 'Ctrl + Backspace', 'Option + Delete', 'Ctrl + Backspace'],
    ['wordjump', 'Jump one word left', 'Typing', 'Ctrl + Left arrow', 'Option + Left arrow', 'Ctrl + Left arrow'],
    ['emoji', 'Emoji and symbol picker', 'Typing', 'Win + .', 'Control + Command + Space', 'Search + Shift + Space'],
    ['newtab', 'New tab', 'Browser', 'Ctrl + T', 'Command + T', 'Ctrl + T'],
    ['closetab', 'Close tab', 'Browser', 'Ctrl + W', 'Command + W', 'Ctrl + W'],
    ['reopentab', 'Bring back a closed tab', 'Browser', 'Ctrl + Shift + T', 'Command + Shift + T', 'Ctrl + Shift + T'],
    ['nexttab', 'Next tab', 'Browser', 'Ctrl + Tab', 'Control + Tab', 'Ctrl + Tab'],
    ['address', 'Jump to the address bar', 'Browser', 'Ctrl + L', 'Command + L', 'Ctrl + L'],
    ['reload', 'Reload the page', 'Browser', 'Ctrl + R', 'Command + R', 'Ctrl + R'],
    ['zoomin', 'Zoom in', 'Browser', 'Ctrl + +', 'Command + +', 'Ctrl + +'],
    ['zoomout', 'Zoom out', 'Browser', 'Ctrl + -', 'Command + -', 'Ctrl + -'],
    ['zoomreset', 'Normal size', 'Browser', 'Ctrl + 0', 'Command + 0', 'Ctrl + 0'],
    ['switchapp', 'Switch between apps', 'Computer', 'Alt + Tab', 'Command + Tab', 'Alt + Tab'],
    ['snip', 'Screenshot of part of the screen', 'Computer', 'Win + Shift + S', 'Command + Shift + 4', 'Ctrl + Shift + Show windows'],
    ['screenshot', 'Screenshot of the whole screen', 'Computer', 'Win + Print Screen', 'Command + Shift + 3', 'Ctrl + Show windows'],
    ['search', 'Search the computer', 'Computer', 'Win', 'Command + Space', 'Search'],
    ['lock', 'Lock the screen', 'Computer', 'Win + L', 'Control + Command + Q', 'Search + L'],
    ['quit', 'Close a frozen app', 'Computer', 'Ctrl + Shift + Esc', 'Command + Option + Esc', 'Search + Esc'],
  ].map(([id, action, group, win, mac, cros]) => ({ id, action, group, win, mac, cros }));

  const HOW_TO = {
    win: 'Windows Alt codes: turn Num Lock on, hold Alt, type the numbers on the number pad (the keys on the right, not the row above the letters), then let go of Alt. No number pad (most laptops)? Press Win + . (or Win + ;) and open the Symbols tab.',
    mac: 'Mac: hold Option (and Shift when shown) and press the key. These match the US / ABC keyboard. For anything else press Control + Command + Space and search.',
  };

  const CATS = {
    conversational: { icon: '💬', name: 'Everyday texting' },
    reactions: { icon: '😂', name: 'Reactions & feelings' },
    genz: { icon: '🔥', name: 'Gen Z & Gen Alpha slang' },
    gaming: { icon: '🎮', name: 'Gaming, streaming & forums' },
    work: { icon: '💼', name: 'Work, email & Slack' },
    tone: { icon: '🏷️', name: 'Tone tags' },
    rude: { icon: '⚠️', name: 'Rude ones (know them, don\'t use them)' },
  };
  const USE = {
    any: 'OK anywhere',
    work: 'OK at work and in school email',
    chat: 'Friends\' chat only',
    avoid: 'Avoid at school and work',
  };

  const R = (term, meaning, cat, use, note, example, formal) => ({ term, meaning, cat, use, note: note || '', example: example || '', formal: formal || '' });
  const SLANG = [
    // ---------------------------------------------------------------- everyday texting
    R('msg', 'message', 'conversational', 'chat', '', 'send me a msg when ur home', 'Send me a message when you are home.'),
    R('l8r / l8tr', 'later', 'conversational', 'chat', '', 'see u l8r', 'See you later.'),
    R('wdym', 'what do you mean?', 'conversational', 'chat', 'Can sound annoyed if there is no smiley.', 'wdym the test is today??', 'What do you mean the test is today?'),
    R('idk', 'I don\'t know', 'conversational', 'chat', '', 'idk which one to pick', 'I don\'t know which one to pick.'),
    R('idc', 'I don\'t care', 'conversational', 'chat', 'Can sound rude or cold. "Either is fine" is kinder.', 'idc where we eat', 'Either place is fine with me.'),
    R('imo / imho', 'in my opinion / in my humble opinion', 'conversational', 'chat', '', 'imo the book was better', 'In my opinion, the book was better.'),
    R('tbh', 'to be honest', 'conversational', 'chat', 'Softens an honest opinion.', 'tbh i liked the first one more', 'To be honest, I liked the first one more.'),
    R('ngl', 'not gonna lie', 'conversational', 'chat', 'Like tbh: an honest admission.', 'ngl that was hard', 'Honestly, that was hard.'),
    R('nvm', 'never mind', 'conversational', 'chat', '', 'nvm i found it', 'Never mind, I found it.'),
    R('brb', 'be right back', 'conversational', 'chat', '', 'brb dinner', 'I\'ll be right back. I\'m having dinner.'),
    R('bbl', 'be back later', 'conversational', 'chat', '', 'bbl going to practice', 'I\'ll be back later. I\'m going to practice.'),
    R('gtg / g2g', 'got to go', 'conversational', 'chat', '', 'gtg my mom is calling', 'I have to go. My mom is calling.'),
    R('ttyl', 'talk to you later', 'conversational', 'chat', '', 'ttyl!', 'Talk to you later!'),
    R('rn', 'right now', 'conversational', 'chat', '', 'cant talk rn', 'I can\'t talk right now.'),
    R('bc / b/c', 'because', 'conversational', 'chat', '', 'late bc of traffic', 'I\'m late because of traffic.'),
    R('w/ / w/o', 'with / without', 'conversational', 'any', 'Fine in your own notes; spell it out in essays.', 'pizza w/o onions', 'Pizza without onions.'),
    R('omw', 'on my way', 'conversational', 'chat', '', 'omw!', 'I\'m on my way!'),
    R('irl', 'in real life', 'conversational', 'chat', '', 'we met irl at camp', 'We met in person at camp.'),
    R('afaik', 'as far as I know', 'conversational', 'chat', '', 'afaik practice is at 5', 'As far as I know, practice is at 5.'),
    R('iirc', 'if I remember correctly', 'conversational', 'chat', '', 'iirc it\'s due friday', 'If I remember correctly, it\'s due Friday.'),
    R('fwiw', 'for what it\'s worth', 'conversational', 'chat', 'Adds a small opinion or tip.', 'fwiw i think u did great', 'For what it\'s worth, I think you did great.'),
    R('ymmv', 'your mileage may vary (it might work differently for you)', 'conversational', 'chat', '', 'this trick worked for me, ymmv', 'This trick worked for me, but it may not work the same for you.'),
    R('tbf', 'to be fair', 'conversational', 'chat', '', 'tbf he did say sorry', 'To be fair, he did apologize.'),
    R('ftw', 'for the win (this is the best)', 'conversational', 'chat', '', 'pizza ftw', 'Pizza is the best choice.'),
    R('hmu', 'hit me up (message or call me)', 'conversational', 'chat', '', 'hmu when ur free', 'Message me when you are free.'),
    R('lmk', 'let me know', 'conversational', 'chat', 'Common in casual work chat too.', 'lmk if u can come', 'Let me know if you can come.'),
    R('wyd', 'what are you doing?', 'conversational', 'chat', '', 'wyd later?', 'What are you doing later?'),
    R('wya', 'where are you (at)?', 'conversational', 'chat', '', 'wya? we\'re here', 'Where are you? We\'re here.'),
    R('iykyk', 'if you know, you know (an inside joke)', 'conversational', 'chat', '', 'that ending tho… iykyk', 'People who saw the ending will understand.'),
    R('icymi', 'in case you missed it', 'conversational', 'work', 'Common in newsletters and posts too.', 'icymi the game moved to sat', 'In case you missed it, the game moved to Saturday.'),
    R('eli5', 'explain like I\'m 5 (explain it very simply)', 'conversational', 'chat', '', 'eli5 how batteries work', 'Can you explain simply how batteries work?'),
    R('lol', 'laughing out loud (that\'s funny)', 'conversational', 'chat', 'Often just means "haha" or softens a message.', 'lol same', 'Haha, same here.'),
    R('omg', 'oh my gosh', 'conversational', 'chat', '', 'omg we won!', 'Wow, we won!'),
    R('thx / ty', 'thanks / thank you', 'conversational', 'chat', '', 'ty for the help', 'Thank you for the help.'),
    R('np / yw', 'no problem / you\'re welcome', 'conversational', 'chat', '', 'np!', 'You\'re welcome!'),
    R('pls / plz', 'please', 'conversational', 'chat', '', 'pls send the notes', 'Please send the notes.'),
    R('u / ur', 'you / your (or you\'re)', 'conversational', 'chat', 'Never in school writing.', 'ur the best', 'You\'re the best.'),
    R('k / kk', 'okay', 'conversational', 'chat', 'A single "k" can sound annoyed.', 'k see u', 'Okay, see you.'),

    // ---------------------------------------------------------------- reactions & feelings
    R('smh', 'shaking my head (disappointed)', 'reactions', 'chat', '', 'forgot my homework again smh', 'I forgot my homework again. I\'m disappointed in myself.'),
    R('ikr', 'I know, right?', 'reactions', 'chat', '', 'ikr that was crazy', 'I know, right? That was crazy.'),
    R('fr / frfr', 'for real (I mean it)', 'reactions', 'chat', '', 'that was hard fr', 'That was really hard.'),
    R('ong', 'on God (I swear it\'s true)', 'reactions', 'chat', 'Swearing on God. Some families and faiths find it disrespectful.', 'i finished it ong', 'I promise I finished it.'),
    R('istg', 'I swear to God', 'reactions', 'chat', 'Swearing on God. Some families and faiths find it disrespectful.', 'istg i studied', 'I promise I studied.'),
    R('dead / ded / 💀', 'laughing so hard', 'reactions', 'chat', '', 'that video 💀', 'That video was hilarious.'),
    R('ijbol', 'I just burst out laughing', 'reactions', 'chat', '', 'ijbol at that meme', 'I just burst out laughing at that meme.'),
    R('rofl', 'rolling on the floor laughing', 'reactions', 'chat', '', 'rofl best joke ever', 'That is the funniest joke ever.'),
    R('lmao', 'laughing really hard', 'reactions', 'avoid', 'The letters hide a rude word. Kids use it a lot; still keep it out of school and work.', 'lmao no way', 'Ha! No way.'),
    R('tmi', 'too much information', 'reactions', 'chat', '', 'ok tmi 😅', 'That is more detail than I needed.'),
    R('fomo', 'fear of missing out', 'reactions', 'chat', '', 'everyone went, major fomo', 'Everyone went, and I felt left out.'),
    R('jomo', 'joy of missing out (happy to stay home)', 'reactions', 'chat', '', 'skipped the party, total jomo', 'I skipped the party and enjoyed a quiet night.'),
    R('tfw', 'that feeling when…', 'reactions', 'chat', '', 'tfw the bell rings early', 'That great feeling when the bell rings early.'),
    R('mfw', 'my face when…', 'reactions', 'chat', 'Usually paired with a picture or emoji.', 'mfw no homework 😎', 'My reaction when there is no homework.'),
    R('pov', 'point of view (a post that shows a scene as if you are in it)', 'reactions', 'chat', 'In school writing, "point of view" means who tells the story.', 'pov: it\'s the last day of school', 'Imagine it is the last day of school.'),
    R('oof', 'ouch (I feel for you)', 'reactions', 'chat', '', 'oof, sorry', 'Ouch, I\'m sorry.'),
    R('yikes', 'that\'s bad or embarrassing', 'reactions', 'chat', '', 'yikes, that\'s awkward', 'That\'s awkward.'),
    R('sheesh', 'wow (really impressed)', 'reactions', 'chat', '', 'sheesh 100 on the test', 'Wow, a 100 on the test!'),

    // ---------------------------------------------------------------- rude ones: explained cleanly, never spelled out
    R('wtf', 'a rude, stronger way to say "what?!"', 'rude', 'avoid', 'Contains a swear word. Say "What?!" or "Are you serious?"', '', 'What? Are you serious?'),
    R('af', 'very / extremely (as in "tired af")', 'rude', 'avoid', 'Contains a swear word. Say "very" or "so".', 'tired af', 'I\'m so tired.'),
    R('stfu', 'a very rude way to say "be quiet" (or "no way!" in shock)', 'rude', 'avoid', 'Contains a swear word and can really hurt. Say "No way!" or "Please stop."', '', 'No way! / Please stop.'),
    R('lmfao', 'an even ruder way to say "laughing really hard"', 'rude', 'avoid', 'Contains two rude words.', '', 'That\'s hilarious.'),
    R('omfg', 'a rude, stronger "oh my gosh"', 'rude', 'avoid', 'Contains a swear word. "OMG" or "Wow" works.', '', 'Oh my gosh!'),
    R('idgaf', 'a very rude way to say "I don\'t care"', 'rude', 'avoid', 'Contains a swear word and sounds hostile.', '', 'It doesn\'t matter to me.'),
    R('bs', 'a rude word for "nonsense" or "that\'s not true"', 'rude', 'avoid', 'Say "That\'s not true" or "That\'s not fair."', '', 'That isn\'t true.'),
    R('ffs', 'a rude way to say "for goodness\' sake" (frustrated)', 'rude', 'avoid', 'Contains a swear word.', '', 'Oh, come on!'),

    // ---------------------------------------------------------------- Gen Z & Gen Alpha
    R('no cap / cap', 'no lie (it\'s true) / a lie', 'genz', 'chat', '', 'best pizza in town, no cap', 'Honestly, this is the best pizza in town.'),
    R('bet', 'okay / sounds good / deal', 'genz', 'chat', '', 'bet, see u at 6', 'Sounds good. See you at 6.'),
    R('slay', 'did something really well', 'genz', 'chat', '', 'u slayed that speech', 'You gave a great speech.'),
    R('ate / left no crumbs', 'did it perfectly', 'genz', 'chat', '', 'she ate that solo, no crumbs', 'Her solo was perfect.'),
    R('mid', 'just average, not great', 'genz', 'chat', 'Can sound harsh about someone\'s work.', 'the movie was mid', 'The movie was just okay.'),
    R('sus', 'suspicious, not trustworthy', 'genz', 'chat', 'From the game Among Us.', 'that link looks sus', 'That link looks suspicious.'),
    R('rizz', 'charm or confidence with people', 'genz', 'chat', '', 'he has so much rizz', 'He is very charming.'),
    R('delulu', 'playfully unrealistic ("delusional")', 'genz', 'chat', '', 'me thinking i\'ll finish in 5 min… delulu', 'I\'m being unrealistic about finishing in five minutes.'),
    R('main character', 'acting like the star of the story', 'genz', 'chat', 'Can be a compliment (confident) or a dig (self-centered).', 'walking in the rain like the main character', 'I felt like the hero of a movie.'),
    R('npc', 'someone acting robotic or unoriginal (like a background video-game character)', 'genz', 'chat', 'Calling a person an NPC is an insult.', '', 'Someone who just follows along.'),
    R('rent free', 'stuck in your head', 'genz', 'chat', '', 'that song lives in my head rent free', 'I can\'t stop thinking about that song.'),
    R('valid', 'makes sense / fair / respected', 'genz', 'chat', '', 'ur feelings are valid', 'Your feelings make sense.'),
    R('bussin', 'really delicious or amazing', 'genz', 'chat', '', 'these tacos are bussin', 'These tacos are delicious.'),
    R('hits different', 'feels special or better than usual', 'genz', 'chat', '', 'cold water after practice hits different', 'Cold water after practice feels especially good.'),
    R('gaslight', 'trick someone into doubting what really happened', 'genz', 'chat', 'A real, serious word for manipulation. Often used jokingly online.', '', 'Make someone doubt their own memory.'),
    R('gatekeep', 'keep something (a tip, a store, a song) to yourself on purpose', 'genz', 'chat', '', 'stop gatekeeping where u got those shoes', 'Please tell me where you bought those shoes.'),
    R('touch grass', 'go outside and take a break from the internet', 'genz', 'chat', 'Usually said as an insult.', '', 'You should take a break from screens.'),
    R('chronically online', 'out of touch from spending too much time online', 'genz', 'chat', 'Usually an insult.', '', 'Someone who spends too much time online.'),
    R('cooked', 'doomed, exhausted or totally beaten', 'genz', 'chat', '', 'test tomorrow, i\'m cooked', 'I\'m not ready for tomorrow\'s test.'),
    R('let him / her cook', 'let them keep going, they\'re doing great', 'genz', 'chat', '', 'he has a plan, let him cook', 'Let him finish; his idea is working.'),
    R('aura / +1000 aura / -1000 aura', 'coolness points (gaining or losing them)', 'genz', 'chat', '', 'tripped on stage, -1000 aura', 'That was embarrassing.'),
    R('brainrot', 'silly, nonsense internet humor (or what too much of it does to you)', 'genz', 'chat', '', '', 'Silly, low-quality internet content.'),
    R('skibidi', 'nonsense filler word from a viral video series', 'genz', 'chat', 'Has no real meaning.', '', ''),
    R('sigma', 'a lone-wolf, self-reliant person', 'genz', 'chat', 'Mostly an online joke.', '', 'An independent person.'),
    R('yap / yapping', 'talking a lot about nothing', 'genz', 'chat', 'Can be rude when said to someone.', 'stop yapping and play', 'Let\'s stop talking and play.'),
    R('glazing', 'praising someone way too much', 'genz', 'chat', '', 'quit glazing the coach', 'You\'re praising the coach too much.'),
    R('ick', 'a sudden feeling of being grossed out by something', 'genz', 'chat', '', 'chewing loud gives me the ick', 'Loud chewing bothers me.'),
    R('beige flag', 'a harmless, odd little habit', 'genz', 'chat', '', '', 'A quirky but harmless habit.'),
    R('situationship', 'a relationship that isn\'t official or clearly defined', 'genz', 'chat', '', '', 'An unclear relationship.'),
    R('ghosting', 'suddenly stopping all contact with no explanation', 'genz', 'chat', 'It hurts people. A short honest message is kinder.', 'he ghosted the group chat', 'He stopped replying with no explanation.'),
    R('breadcrumbing', 'giving someone just enough attention to keep them hoping', 'genz', 'chat', '', '', 'Giving someone the bare minimum attention.'),
    R('ratio / ratioed', 'when a reply gets more likes than the post it answers', 'genz', 'chat', '', 'that post got ratioed', 'The reply was more popular than the post.'),
    R('clout', 'online fame or influence', 'genz', 'chat', '', 'doing it for the clout', 'Doing it to look popular.'),
    R('stan', 'a super-dedicated fan (or to be one)', 'genz', 'chat', '', 'i stan this band', 'I\'m a huge fan of this band.'),
    R('simp', 'someone who tries way too hard for a person who isn\'t interested', 'genz', 'avoid', 'Can come across as rude.', '', 'Someone trying too hard to impress.'),
    R('ok boomer', 'a dismissive "you\'re out of touch" said to older people', 'genz', 'avoid', 'Can come across as rude and disrespectful.', '', ''),
    R('karen', 'a demanding, entitled person who makes a scene', 'genz', 'avoid', 'Can come across as rude, and it\'s a real person\'s name.', '', 'A demanding customer.'),
    R('tea / spill the tea', 'gossip / tell the gossip', 'genz', 'chat', '', 'ok spill the tea', 'Tell me what happened.'),
    R('shade / throwing shade', 'a sneaky put-down', 'genz', 'chat', '', 'was that shade?', 'Was that a hidden insult?'),
    R('flex / weird flex', 'showing off / a strange thing to brag about', 'genz', 'chat', '', 'new shoes, big flex', 'He\'s showing off his new shoes.'),
    R('drip', 'stylish clothes', 'genz', 'chat', '', 'the drip today 🔥', 'Your outfit looks great today.'),
    R('vibe check', 'checking someone\'s mood or the feel of a place', 'genz', 'chat', '', 'vibe check: how\'s everyone?', 'How is everyone feeling?'),
    R('lowkey / highkey', 'quietly, a little / openly, a lot', 'genz', 'chat', '', 'lowkey nervous, highkey excited', 'I\'m a little nervous and very excited.'),
    R('periodt', 'end of discussion (I\'m sure)', 'genz', 'chat', '', 'best team ever, periodt', 'This is the best team, and that\'s final.'),
    R('say less', 'got it, no need to explain', 'genz', 'chat', '', 'free pizza? say less', 'Free pizza? I\'m in.'),
    R('we move', 'that went badly, but we keep going', 'genz', 'chat', '', 'lost the game. we move', 'We lost, but we\'ll keep going.'),
    R('goated / GOAT', 'the greatest of all time / really great', 'genz', 'chat', '', 'that player is goated', 'That player is one of the best ever.'),
    R('W / L', 'a win / a loss (good thing / bad thing)', 'genz', 'chat', '', 'no school tomorrow, huge W', 'No school tomorrow is great news.'),
    R('based', 'confident in your own opinion, not caring what others think', 'genz', 'chat', '', '', 'Confident in your own view.'),

    // ---------------------------------------------------------------- gaming, streaming & forums
    R('gg / ggwp', 'good game / good game, well played', 'gaming', 'chat', 'Good sportsmanship after a match.', 'gg everyone', 'Good game, everyone.'),
    R('glhf', 'good luck, have fun', 'gaming', 'chat', 'Friendly before a match.', '', 'Good luck and have fun.'),
    R('afk', 'away from keyboard', 'gaming', 'chat', '', 'afk 2 min', 'I\'ll be away for two minutes.'),
    R('op', 'overpowered (too strong) / original poster (who started the thread)', 'gaming', 'chat', '', 'that sword is op', 'That sword is too powerful.'),
    R('oc', 'original content / original character', 'gaming', 'chat', '', 'meet my oc', 'This is a character I created.'),
    R('nerf / buff', 'make weaker / make stronger (after an update)', 'gaming', 'chat', '', 'they nerfed my main', 'The update made my character weaker.'),
    R('meta', 'the most effective tactics available right now', 'gaming', 'chat', '', 'what\'s the meta this season?', 'What is the best strategy this season?'),
    R('lag', 'delay from a slow connection', 'gaming', 'chat', '', 'sorry lag', 'Sorry, my connection is slow.'),
    R('camping', 'staying in one spot to get an advantage', 'gaming', 'chat', '', '', 'Waiting in one place to ambush others.'),
    R('sweat / tryhard', 'someone playing way too intensely', 'gaming', 'chat', 'Usually an insult.', '', 'A very intense player.'),
    R('noob / newb', 'a beginner', 'gaming', 'chat', '"Newb" is friendly; "noob" is often an insult.', '', 'A beginner.'),
    R('smurf', 'a skilled player using a new low-level account', 'gaming', 'chat', 'Seen as unfair to beginners.', '', ''),
    R('pwned / rekt', 'beaten badly', 'gaming', 'chat', '', 'we got rekt', 'We lost badly.'),
    R('ftfy', 'fixed that for you (a joking correction)', 'gaming', 'chat', 'Can come across as snarky.', '', ''),
    R('til', 'today I learned', 'gaming', 'chat', '', 'til octopuses have 3 hearts', 'Today I learned that octopuses have three hearts.'),
    R('ama', 'ask me anything', 'gaming', 'chat', '', '', 'Ask me any questions.'),
    R('tl;dr / tldr', 'too long; didn\'t read (or: here is the short version)', 'gaming', 'chat', 'As a summary at the top of a post, it\'s helpful. Said to someone, it\'s rude.', 'tl;dr: meeting moved to 3', 'Summary: the meeting moved to 3.'),
    R('nsfw / nsfl', 'not safe for work / not safe for life: content not OK to open at school or work', 'gaming', 'avoid', 'A warning label. If you see it, don\'t open it, and tell a parent if something bothers you.', '', ''),
    R('sauce', 'source (where is this from?)', 'gaming', 'chat', '', 'sauce?', 'What is the source?'),
    R('copypasta', 'a block of text people copy and paste again and again', 'gaming', 'chat', '', '', ''),
    R('lurker', 'someone who reads but never posts', 'gaming', 'chat', '', '', 'Someone who reads without commenting.'),

    // ---------------------------------------------------------------- work, email & Slack
    R('eod / eow / eom', 'end of day / week / month', 'work', 'work', '', 'please send it by eod', 'Please send it by the end of the day.'),
    R('cob', 'close of business (end of the workday)', 'work', 'work', '', 'need this by cob friday', 'I need this by the end of the workday Friday.'),
    R('ooo', 'out of office', 'work', 'work', '', 'ooo until monday', 'I\'m out of the office until Monday.'),
    R('wfh / rto', 'work from home / return to office', 'work', 'work', '', 'wfh today', 'I\'m working from home today.'),
    R('eta', 'estimated time of arrival (when will it be ready or when will you get here?)', 'work', 'any', '', 'eta on the report?', 'When will the report be ready?'),
    R('tbd / tba / tbc', 'to be determined / announced / confirmed', 'work', 'any', '', 'location tbd', 'The location has not been decided yet.'),
    R('fyi / fya', 'for your information / for your action', 'work', 'work', '', 'fyi the school is closed monday', 'For your information, school is closed Monday.'),
    R('asap', 'as soon as possible', 'work', 'work', 'Can feel pushy. A real date is clearer.', 'reply asap', 'Please reply as soon as you can.'),
    R('ptal', 'please take a look', 'work', 'work', 'Common with programmers.', '', 'Please take a look.'),
    R('lgtm', 'looks good to me (approved)', 'work', 'work', 'Common with programmers.', '', 'It looks good to me.'),
    R('wip', 'work in progress (not finished yet)', 'work', 'work', '', '', 'This is still a work in progress.'),
    R('poc', 'point of contact / proof of concept', 'work', 'work', '', '', ''),
    R('kpi / okr', 'key performance indicator / objectives and key results (ways to measure goals)', 'work', 'work', '', '', ''),
    R('roi', 'return on investment (what you get back for what you put in)', 'work', 'work', '', '', ''),
    R('b2b / b2c / saas', 'business to business / business to consumer / software as a service', 'work', 'work', '', '', ''),
    R('ping', 'send a quick message', 'work', 'work', '', 'ping me when ready', 'Message me when you\'re ready.'),
    R('circle back / touch base', 'talk again later / check in', 'work', 'work', '', 'let\'s circle back tomorrow', 'Let\'s talk about this again tomorrow.'),
    R('bandwidth', 'time or energy to take on more work', 'work', 'work', '', 'no bandwidth this week', 'I don\'t have time for more this week.'),
    R('deep dive', 'a close, detailed look', 'work', 'work', '', '', 'A detailed study.'),
    R('low-hanging fruit', 'easy, quick wins', 'work', 'work', '', '', 'The easiest tasks to finish first.'),
    R('move the needle', 'make a real difference', 'work', 'work', '', '', 'Make a meaningful difference.'),
    R('per my last email', 'a polite-sounding way to say "read what I already wrote"', 'work', 'work', 'Often sounds annoyed.', '', 'As I mentioned earlier…'),

    // ---------------------------------------------------------------- tone tags
    R('/s', 'sarcasm (I don\'t mean it literally)', 'tone', 'chat', '', 'oh great, more homework /s', 'I\'m being sarcastic.'),
    R('/j', 'joking', 'tone', 'chat', '', 'ur banned from my house /j', 'I\'m joking.'),
    R('/hj', 'half-joking', 'tone', 'chat', '', '', 'I\'m half joking.'),
    R('/srs', 'serious', 'tone', 'chat', '', 'i need help /srs', 'I\'m serious.'),
    R('/gen', 'genuine question or comment', 'tone', 'chat', '', 'what does that mean? /gen', 'I genuinely want to know.'),
    R('/lh', 'lighthearted', 'tone', 'chat', '', '', 'Said in a light, friendly way.'),
    R('/nm', 'not mad', 'tone', 'chat', '', 'u forgot again lol /nm', 'I\'m not upset.'),
    R('/pos / /neg', 'positive / negative meaning', 'tone', 'chat', '', 'that was wild /pos', 'I mean it in a good way.'),
    R('/p', 'platonic (as friends)', 'tone', 'chat', '', 'love u /p', 'I mean it as a friend.'),
    R('/r', 'romantic', 'tone', 'chat', '', '', ''),
  ];

  // Search: exact term first, then term starts with, then meaning contains.
  function norm(s) { return String(s || '').toLowerCase().replace(/[“”"']/g, '').trim(); }
  function terms(e) { return e.term.split(' / ').map(norm); }
  function search(q, cat) {
    const n = norm(q);
    let list = cat && cat !== 'all' ? SLANG.filter(e => e.cat === cat) : SLANG.slice();
    if (!n) return list;
    const score = e => {
      const t = terms(e);
      if (t.includes(n)) return 0;
      if (t.some(x => x.startsWith(n))) return 1;
      if (norm(e.meaning).includes(n)) return 2;
      if (norm(e.note).includes(n) || norm(e.example).includes(n)) return 3;
      return 9;
    };
    return list.map(e => [score(e), e]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  }
  function findSymbol(q) {
    const n = norm(q);
    return SYMBOLS.filter(s => s.char === String(q).trim() || norm(s.name).includes(n) || s.id === n);
  }

  root.PAPT_SHORTHAND = { SYMBOLS, SLANG, CATS, USE, HOW_TO, SHORTCUTS, search, findSymbol };
})(typeof window !== 'undefined' ? window : globalThis);
