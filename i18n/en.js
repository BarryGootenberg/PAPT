// English (left to right). The BASE dictionary: every key here must exist in es.js and he.js
// with the same {placeholders} (tests/i18n.test.mjs fails the deploy otherwise).
// Plural values are objects keyed by Intl.PluralRules category; "other" is required.
(window.PAPT_I18N_DICTS = window.PAPT_I18N_DICTS || {}).en = {
  // navigation (nav.js)
  'nav.back': 'Back',
  'nav.home': 'Home',
  'nav.theme': 'Change theme',
  'nav.backLabel': 'Back',
  'nav.rightLabel': 'Theme and home',

  // theme + language sheet (theme.js)
  'sheet.title': 'Make it yours',
  'sheet.sub': 'Pick a look. It changes the whole app on this device.',
  'sheet.close': 'Close',
  'sheet.aria': 'Pick a theme',
  'sheet.avatars': 'Tutor picture',
  'sheet.lang': 'App language',
  'sheet.langSub': 'Buttons and menus, and the language your tutor talks to you in. Your classes stay in their own language.',

  // home: modes
  'home.check.title': 'Check My Work',
  'home.check.sub': 'Homework review and feedback',
  'home.check.msg': "Check my work! I finished my homework and I'm sending a photo.",
  'home.stuck.title': "I'm Stuck",
  'home.stuck.sub': 'Step-by-step hints, never the answer',
  'home.stuck.msg': "I'm stuck on my homework.",
  'home.learn.title': 'Learn It',
  'home.learn.sub': 'Explore and master new ideas',
  'home.learn.msg': "I didn't get something from class. Can you teach it to me?",
  'home.quests': "Today's quests",
  'home.weak.title': 'Weak-spot boss fight',
  'home.weak.sub': 'Fresh questions made for you',
  'home.profile': '🪪 My Profile',
  'home.done': '📝 Done for today',
  'home.parent': '👪 Parent Center',
  'home.themeBtn': '🎨 Theme',
  'home.signOut': '🚪 Sign out',

  // home: hero + suggestions
  'hero.title': 'The tutor that learns you.',
  'hero.sub': 'It learns how you think, then teaches the way you learn best. Pick a mode or ask anything below.',
  'sugg.review': 'Review my math worksheet',
  'sugg.review.msg': "Can you review my math worksheet? I'll send a photo.",
  'sugg.photo': 'Explain photosynthesis',
  'sugg.photo.msg': 'Explain photosynthesis to me step by step.',
  'sugg.essay': 'Help with essay structure',
  'sugg.essay.msg': 'Help me plan the structure of my essay.',
  'sugg.quiz': 'Practice quiz',
  'sugg.quiz.msg': 'Give me a practice quiz on what I learned this week.',
  'sugg.plan': 'Study plan for a test',
  'sugg.plan.msg': 'Make me a study plan for my next test.',

  // composer
  'composer.placeholder': 'Ask anything or upload homework…',
  'composer.aria': 'Message to your tutor',
  'composer.send': '➤ Send',
  'composer.photo': '🖼 Add Photo',
  'composer.snap': '📸 Capture Screen',
  'composer.thinking': 'Thinking…',
  'tools.boss': '⚔️ Boss Fight',
  'tools.learn': '📚 Learn',
  'tools.prayers': '🙏 Prayers',
  'tools.barmitzvah': '📜 Bar Mitzvah',
  'tools.ai': '🤖 Build with AI',

  // arena
  'arena.title': 'Challenge Arena & Subjects',
  'arena.aria': 'Challenge arena and subjects',
  'arena.tab.arena': 'Challenge Arena',
  'arena.tab.study': 'Study Tools',
  'arena.tab.quests': 'Weekly Quests',
  'common.soon': 'Coming soon',
  'common.cancel': 'Cancel',
  'common.start': 'Start',
  'common.close': 'Close',
  'common.next': 'Next ›',

  // rematch
  'home.signOutParent': '🚪 Sign out (parent)',
  'rematch.continue': 'Continue Rematch',
  'rematch.title': '⚔️ Skill Rematch',
  'rematch.start': 'Start Rematch',
  'rematch.answer': 'Your answer',
  'rematch.lock': 'Lock it in',
  'rematch.help': '💡 Get help from your tutor',
  'rematch.skip': 'Skip for now',

  // counters (plural sets)
  'streak.days': { one: '{count} day in a row', other: '{count} days in a row' },
  'boss.hits': { one: '{count} hit left', other: '{count} hits left' },
  'quests.left': { zero: 'All quests done!', one: '{count} quest left', other: '{count} quests left' },

  // Boss Fight perks
  'perk.shield': 'Shield: blocks one miss',
  'perk.hint': 'Free hint',
  'perk.double': 'Double damage next hit',
  'perk.freeze': 'Freeze the timer',

  // parent digest labels
  'digest.title': 'Weekly report',
  'digest.sessions': { one: '{count} session', other: '{count} sessions' },
  'digest.minutes': { one: '{count} minute', other: '{count} minutes' },
  'digest.mastered': 'Mastered',
  'digest.practice': 'Needs practice',
  'digest.talk': 'Talk about this',
};
