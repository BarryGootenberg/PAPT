import sys; sys.path.insert(0, '/home/claude/gen')
from lsgen import *
CDC = lambda u: gov('CDC', 'https://www.cdc.gov', u)
MEDLINE = lambda u: gov('MedlinePlus (NIH)', 'https://medlineplus.gov', u)
ADULT = "Not sure or it's getting worse? Tell a trusted adult or a doctor."

K('self.brush-teeth', 'Teeth Like a Pro', '2 minutes, gumline, floss, fresh brush', 1, 'Toothbrush cup', 'Bright Smile', 'Two minutes, twice a day.',
  'Two-minute challenge: Brush for a full 2 minutes with a timer, morning and night, for 3 days.', [
  V('brush', 'Brush 2 Full Minutes', '1-2', 'checklist.svg', [
    Q("How long should you brush?", "Two full minutes, twice a day. Most people quit way earlier.", "Brush for:", "2 minutes", ["10 seconds", "10 minutes"], "Use a timer or a song."),
    T("Every tooth, every side.", "Small circles at the gumline, outsides, insides, chewing tops, then your tongue.", "Order the brush", ["Small circles at the gumline", "Inside surfaces", "Chewing tops", "Brush your tongue"]),
  ]),
  V('floss', 'Floss With the C-Shape', '3-5', 'checklist.svg', [
    Q("How do you hug a tooth with floss?", "Curve the floss into a C around each tooth and slide it gently under the gumline.", "Floss shape:", "A C around each tooth", ["Straight snap down", "Skip the back teeth"], "Gentle, not sawing."),
    Q("When do you get a new toothbrush?", "About every 3 months, when bristles fray, or after you've been sick.", "Replace your brush:", "Every 3 months or after being sick", ["Once every 5 years", "Never"], "Frayed bristles don't clean well."),
  ]),
], sources=gov('NIH - National Institute of Dental and Craniofacial Research', 'https://www.nidcr.nih.gov', 'brushing and flossing'))

K('self.skin-hair', 'Skin + Hair Basics', 'Face, hair and lips that feel good', 2, 'Washcloth', 'Fresh Face', 'Gentle wins.',
  'Routine check: Try a gentle morning and night face wash routine for 5 days.', [
  V('face', 'Wash Your Face Gently', '3-5', 'sink.svg', [
    Q("Wash your face with...", "Lukewarm water and a gentle cleanser, then pat dry. Scrubbing hard irritates skin.", "Use:", "Lukewarm water, gentle cleanser", ["Hot water and scrubbing", "Dish soap"], "Pat, don't rub.", st='water'),
    Q("How often?", "Morning and night is plenty, plus after sweating.", "Wash your face:", "Morning and night", ["Ten times a day", "Once a month"], "Overwashing dries skin out.", st='clean-dry'),
  ]),
  V('hair', 'Wash Hair for Your Type', '6-8', 'checklist.svg', [
    Q("Hair gets oily by the next day. Wash it...", "Oily hair may need washing more often. Dry or curly hair often does better with fewer washes.", "Oily hair:", "May need washing more often", ["Never needs washing", "Needs dish soap"], "Every head is different."),
    Q("Where does conditioner go?", "Mostly the middle to the ends, where hair is driest, then rinse.", "Conditioner goes:", "Middle to ends", ["Only on the scalp", "On your face"], "Ends need moisture most."),
  ]),
  V('lips-skin', 'Chapped Lips + Dry Skin', '6-8', 'checklist.svg', [
    Q("Lips cracked and dry. Lick them?", "Licking dries them more. Use a plain lip balm instead.", "Chapped lips:", "Use lip balm, stop licking", ["Lick them often", "Peel the skin"], "Spit evaporates and dries lips."),
    Q("Dry, itchy skin after showers?", "Short lukewarm showers, then moisturizer on damp skin.", "Help dry skin with:", "Lukewarm showers + moisturizer", ["Super hot long showers", "Scratching"], "Lock in moisture right after."),
  ]),
])

K('self.deodorant', 'Smell Fresh', 'Deodorant, sweaty gear and stinky shoes', 2, 'Gear bag', 'Fresh Squad', 'Dry it out, wash it often.',
  'Gear rescue: Air out your sports bag and shoes after your next practice.', [
  V('deo', 'Deodorant vs Antiperspirant', '6-8', 'checklist.svg', [
    Q("Antiperspirant does what?", "Antiperspirant cuts down sweat. Deodorant covers odor. Many products do both.", "Antiperspirant:", "Reduces sweat", ["Only adds perfume", "Is a soap"], "Check the label for which you have."),
    Q("When does it work best?", "Put it on clean, dry skin. Many antiperspirants work best at night.", "Apply to:", "Clean, dry skin", ["Over old sweat", "Wet skin right out of the pool"], "Clean first."),
  ]),
  V('gear', 'Stink-Free Gear', '6-8', 'checklist.svg', [
    Q("Sweaty clothes after practice. Leave them in the bag?", "Take them out right away. Stuff left damp in a bag grows bacteria and smell.", "After practice:", "Take gear out to air dry", ["Zip it in the bag for days", "Wear it again tomorrow"], "Air is the enemy of stink."),
    Q("Smelly sneakers fix?", "Pull out the insoles, air them out, and sprinkle baking soda overnight.", "Deodorize shoes with:", "Air out + baking soda", ["Perfume only", "A hot oven"], "Rotate pairs if you can."),
  ]),
])

K('self.nails', 'Nail Care', 'Trim straight, no ouchy corners', 1, 'Nail clippers', 'Neat Hands', 'Straight across.',
  'Trim day: Trim your nails after a shower when they\'re softer.', [
  V('trim', 'Trim Nails Straight Across', '3-5', 'checklist.svg', [
    Q("Toenails: what shape?", "Straight across, not curved deep into the corners. That helps stop ingrown nails.", "Trim toenails:", "Straight across", ["Curved deep in the corners", "As short as possible"], "Leave a little white edge."),
    Q("Best time to trim?", "After a bath or shower, when nails are softer.", "Trim after:", "A shower", ["Running a race", "Eating"], "Soft nails cut cleaner."),
  ]),
], sources=MEDLINE("nail care, ingrown toenails"))

K('self.sunscreen', 'Sun Smart', 'SPF 30+, reapply, lips too', 1, 'Sunscreen bottle', 'Sun Shield', 'Every 2 hours, and after the pool.',
  'Beach ready: Put sunscreen on 15 minutes before going outside and reapply after 2 hours.', [
  V('spf', 'Sunscreen Basics', '1-2', 'checklist.svg', [
    Q("Which sunscreen is a good pick?", "Broad-spectrum SPF 30 or higher protects against both kinds of sunburn rays.", "Pick:", "Broad-spectrum SPF 30+", ["SPF 2", "Baby oil"], "Florida sun is strong."),
    Q("Reapply how often outside?", "Every 2 hours, and right after swimming or heavy sweating.", "Reapply:", "Every 2 hours and after swimming", ["Once a summer", "Only on cloudy days"], "Water washes it off."),
  ]),
  V('spots', 'Missed Spots + Lips', '3-5', 'checklist.svg', [
    Q("Most-missed sunscreen spots?", "Ears, back of the neck, tops of feet and your part line burn the most.", "Often missed:", "Ears and back of the neck", ["Inside your elbow only", "Your palms"], "Ask someone to get your back."),
    Q("Lips can sunburn too. Use...", "A lip balm with SPF 15 or higher.", "Protect lips with:", "Lip balm with SPF", ["Nothing", "Regular chapstick only"], "Reapply after eating."),
  ]),
], sources=gov('FDA - Sunscreen', 'https://www.fda.gov/drugs/understanding-over-counter-medicines/sunscreen-how-help-protect-your-skin-sun', 'SPF and reapplication'))

K('self.clean-gear', 'Clean Your Gear', 'Glasses and earbuds, cleaned right', 1, 'Lens cloth', 'Crystal Clear', 'Microfiber, never your shirt.',
  'Gear clean: Clean your glasses, sunglasses or earbuds the right way today.', [
  V('glasses', 'Glasses Without Scratches', '3-5', 'checklist.svg', [
    Q("Smudgy glasses. Wipe on your shirt?", "Shirts grind dust into lenses. Rinse, a drop of dish soap, rinse, dry with microfiber.", "Clean glasses with:", "Water, mild soap, microfiber", ["Your T-shirt", "A paper towel"], "Paper towels scratch."),
    Q("Where do glasses go when off?", "In their case, or folded with lenses facing up.", "Store glasses:", "In the case", ["Lenses down on the table", "In your back pocket"], "Cases save lenses."),
  ]),
  V('earbuds', 'Clean Earbuds', '3-5', 'checklist.svg', [
    Q("Gunk on earbud mesh. Clean with...", "A dry soft brush or cotton swab. Never run them under water.", "Clean earbuds with:", "A dry soft brush", ["Running water", "A sharp pin"], "Water ruins electronics."),
    Q("Share earbuds with friends?", "Better not. Ears share germs. Wipe them if you do.", "Sharing earbuds:", "Best avoided", ["Totally fine always", "Required"], "Your ears, your buds."),
  ]),
])

K('self.travel-bag', 'Pack Your Kit', 'Toiletry bag and a just-in-case pouch', 2, 'Toiletry bag', 'Packed + Ready', 'Pack it before you need it.',
  'Kit build: Build a small backup pouch for your backpack with things you might need at school.', [
  V('toiletry', 'Travel Toiletry Bag', '3-5', 'checklist.svg', [
    T("Pack the basics.", "Toothbrush, toothpaste, deodorant, hairbrush, and any travel sizes you use.", "Order the pack", ["Toothbrush and toothpaste", "Deodorant", "Hairbrush or comb", "Zip it into one bag"]),
    Q("Flying with lotion in your carry-on?", "Liquids in a carry-on must be travel size and fit in one quart bag.", "Carry-on liquids:", "Travel size, in one quart bag", ["Any size bottle", "Not allowed at all"], "Pack big bottles in checked bags."),
  ]),
  V('backup-pouch', 'Backpack Backup Pouch', '6-8', 'checklist.svg', [
    Q("What belongs in a backpack backup pouch?", "Bandages, tissues, lip balm, a hair tie, and personal hygiene or period supplies if you use them.", "A good pouch has:", "Bandages, tissues, hygiene supplies", ["Candy only", "Nothing"], "Restock when you use something."),
    Q("Used the last item in the pouch?", "Restock it that day so it's ready next time.", "When you use something:", "Restock it soon", ["Leave it empty", "Throw the pouch away"], "A backup only helps if it's full."),
  ]),
])

K('self.small-fixes', 'Small Body Fixes', 'Nosebleeds and splinters, handled', 2, 'Tweezers', 'Quick Fix', 'Lean forward, pinch, wait.',
  'First aid shelf: With a parent, find where the tweezers and bandages are kept at home.', [
  V('nosebleed', 'Stop a Nosebleed', '3-5', 'checklist.svg', [
    Q("Nosebleed! Tilt your head back?", "Lean forward so blood doesn't run down your throat. Pinch the soft part of your nose.", "During a nosebleed:", "Lean forward, pinch the soft part", ["Tilt your head way back", "Lie flat"], "Forward, not back."),
    Q("How long do you pinch?", "About 10 minutes without letting go to peek. Get an adult if it won't stop after 20.", "Pinch for:", "About 10 minutes, no peeking", ["5 seconds", "Until bedtime"], "Peeking restarts the bleeding."),
  ]),
  V('splinter', 'Remove a Splinter', '3-5', 'checklist.svg', [
    T("Clean, pull, clean.", "Wash hands and the spot, grab the splinter end with clean tweezers, pull the way it went in.", "Order the steps", ["Wash hands and the spot", "Grab the end with clean tweezers", "Pull out the way it went in", "Wash again and bandage"]),
    Q("Deep splinter you can't reach?", "Don't dig. Tell an adult. Deep ones may need a doctor.", "Deep splinter:", "Tell an adult", ["Dig with a pin", "Ignore it forever"], "Digging causes infection."),
  ]),
], safety=[ADULT], sources=MEDLINE("nosebleeds, splinters"))

K('self.shave', 'Shave Safely', 'Clean blade, with the grain, no nicks', 3, 'Razor', 'Smooth Move', 'Wet skin, sharp blade, go slow.',
  'Talk it out: Ask a parent or trusted adult to walk you through their shaving routine.', [
  V('shave', 'Shaving Basics', '9-12', 'sink.svg', [
    T("Prep, shave, rinse.", "Wet skin with warm water, use shaving cream, shave with the grain, rinse the blade often.", "Order the shave", ["Wet skin with warm water", "Apply shaving cream or gel", "Shave with the grain, light strokes", "Rinse blade often, rinse skin"], st='water'),
    Q("Razor feels like it's tugging.", "A dull blade causes nicks and bumps. Swap in a new blade.", "A tugging razor:", "Needs a new blade", ["Needs more pressure", "Is working perfectly"], "Never share razors.", st='soapy'),
  ]),
], hazards=['blade'], safety=["Never share razors."])

K('self.sleep', 'Sleep Better', 'Wind down, wake up, feel good', 2, 'Alarm clock', 'Sleep Champ', 'Same time, screens off.',
  'Sleep week: For 5 nights, put screens away 30 minutes before bed and write how you feel each morning.', [
  V('wind-down', 'Wind-Down Routine', '3-5', 'checklist.svg', [
    Q("Best last 30 minutes before bed?", "Calm stuff: shower, read, stretch. Screens and bright light keep your brain awake.", "Before bed try:", "Reading or stretching", ["Gaming on your phone", "A big soda"], "Screens wake your brain up."),
    Q("Where does your phone sleep?", "Charging outside your bedroom, or across the room.", "Phone at night:", "Charging away from your bed", ["Under your pillow", "In your hand"], "Out of reach, out of mind."),
  ]),
  V('first-alarm', 'Wake on the First Alarm', '6-8', 'checklist.svg', [
    Q("Snooze button: friend or foe?", "Snoozing breaks sleep into choppy bits that leave you groggier.", "Snoozing:", "Usually makes you groggier", ["Gives you real rest", "Is required"], "Set the real time and get up."),
    Q("Trick to beat the snooze?", "Put the alarm across the room so you have to get up to turn it off.", "Beat snoozing by:", "Alarm across the room", ["Alarm under the pillow", "Five alarms in bed"], "Up, light on, water."),
  ]),
  V('sleep-log', 'Sleep Log + Schedule Shifts', '9-12', 'paper-form.svg', [
    FORM("Track sleep vs mood for a week.", "Write bedtime, wake time and how you felt. Patterns show up fast.", 'Sleep log', "Your sleep log (stays on this device)",
      [('bed', 'Bedtime', '10:30 PM'), ('wake', 'Wake time', '6:45 AM'), ('mood', 'Next-day mood', 'Focused, tired, cranky...')]),
    Q("Trip or late night threw off your schedule. Fix?", "Get morning daylight and shift bedtime about 30 minutes a night back to normal.", "Reset your clock with:", "Morning light, small bedtime shifts", ["Sleeping until 3 PM", "Energy drinks"], "Light resets your body clock."),
  ]),
], sources=CDC("sleep habits"))

K('self.move', 'Move Every Day', 'Stretch, warm up, quick home workouts', 2, 'Workout mat', 'Motion Maker', 'Ten minutes beats zero.',
  'Ten a day: Do 10 minutes of movement every day for one week.', [
  V('stretch', 'Morning Stretch', '3-5', 'checklist.svg', [
    Q("How should a stretch feel?", "A gentle pull, never sharp pain. Breathe and hold about 20 seconds.", "A good stretch is:", "A gentle pull", ["Sharp pain", "Bouncing hard"], "No bouncing."),
    T("5-minute wake-up.", "Reach up, side bends, slow neck rolls, touch toes gently.", "Order a quick stretch", ["Reach up tall", "Side bends", "Slow neck rolls", "Gentle toe touch"]),
  ]),
  V('warm-cool', 'Warm Up + Cool Down', '6-8', 'checklist.svg', [
    Q("Before a run or game?", "A few minutes of easy movement like jogging or jumping jacks warms muscles up.", "Warm up with:", "Easy jogging or jumping jacks", ["Sprinting cold", "Sitting still"], "Warm muscles get hurt less."),
    Q("After exercise?", "Walk it out and stretch so your heart rate comes down slowly.", "Cool down by:", "Walking and stretching", ["Stopping and lying down instantly", "Another sprint"], "Ease out of it."),
  ]),
  V('home-workout', 'No-Equipment Workout', '6-8', 'checklist.svg', [
    T("Build a 10-minute circuit.", "Squats, push-ups, jumping jacks, plank: 40 seconds each, rest, repeat.", "Order a simple circuit", ["Squats", "Push-ups (knees are fine)", "Jumping jacks", "Plank"]),
    Q("Best goal to start a habit?", "Small and daily, like 10 minutes, beats one huge workout a month.", "A good starter goal:", "10 minutes a day", ["2 hours once a month", "Nothing until summer"], "Habits grow from small starts."),
  ]),
], sources=gov('HHS - Physical Activity Guidelines', 'https://health.gov/our-work/nutrition-physical-activity/physical-activity-guidelines', 'daily activity for kids and teens'))

K('self.hydrate', 'Stay Hydrated', 'Sip all day and spot thirst trouble', 1, 'Water bottle', 'Hydro Hero', 'Sip before you\'re thirsty.',
  'Bottle buddy: Carry a refillable water bottle to school for a week and refill it at lunch.', [
  V('sip', 'Sip All Day', '1-2', 'checklist.svg', [
    Q("Best way to drink water?", "Small sips all day beat chugging a lot at once.", "Drink water by:", "Sipping all day", ["One giant chug at night", "Only when dizzy"], "A bottle with you makes it easy."),
    Q("Best drink when thirsty?", "Water. Soda and sweet drinks add lots of sugar.", "Thirsty? Grab:", "Water", ["Soda", "Energy drink"], "Water first."),
  ]),
  V('signs', 'Spot Dehydration', '3-5', 'checklist.svg', [
    Q("Which is a sign you need more water?", "Dark yellow pee, headache, tiredness and dry mouth can mean you're low on water.", "A dehydration sign:", "Dark yellow pee", ["Clear pee", "Feeling great"], "Pale yellow is the goal."),
    Q("Dizzy, confused, or can't keep water down?", "That's serious. Get an adult right away.", "Dizzy and confused:", "Get an adult now", ["Keep playing", "Wait until tomorrow"], "Serious signs need help."),
  ]),
], safety=[ADULT], sources=CDC("water and healthy drinks"))

K('self.desk-setup', 'Desk Posture', 'Screen setup that saves your neck and eyes', 2, 'Desk chair', 'Posture Pro', 'Feet flat, screen at eye level.',
  'Desk fix: Adjust your homework chair and screen height using the checklist.', [
  V('setup', 'Chair + Screen Height', '6-8', 'checklist.svg', [
    Q("Top of the screen should be...", "About eye level, an arm's length away, so you don't hunch.", "Screen top at:", "About eye level", ["Down at your knees", "Up at the ceiling"], "Stack books under a laptop."),
    Q("Feet while sitting?", "Flat on the floor or a footrest, knees about level with hips.", "Feet go:", "Flat on the floor", ["Dangling", "Tucked under you all day"], "Stable feet, straight back."),
  ]),
  V('20-20-20', 'The 20-20-20 Eye Break', '3-5', 'checklist.svg', [
    Q("The 20-20-20 rule means...", "Every 20 minutes, look at something 20 feet away for 20 seconds.", "20-20-20:", "Every 20 min, look 20 ft away for 20 sec", ["20 hours of screens", "Blink 20 times a year"], "Eyes relax when they look far."),
    Q("Eyes dry and tired after screens?", "Take breaks and blink more. Screens make us blink less.", "Tired eyes need:", "Breaks and blinking", ["Brighter screen in the dark", "Rubbing hard"], "Rest them often."),
  ]),
])

K('self.body-signals', 'Listen to Your Body', 'Soreness vs injury, and head-bump warning signs', 3, 'Ice pack', 'Body Aware', 'Sharp pain means stop.',
  'Coach talk: Ask a coach or parent what your team does when someone bumps their head.', [
  V('sore-vs-hurt', 'Soreness vs Injury', '6-8', 'checklist.svg', [
    Q("Dull ache in your legs the day after a new workout.", "That's normal muscle soreness. It fades in a few days.", "Dull ache after exercise:", "Normal soreness", ["A broken bone", "A reason to never move again"], "Gentle movement helps."),
    Q("Sudden sharp pain, swelling, or you can't put weight on it.", "Stop and tell an adult. That could be an injury that needs a doctor.", "Sharp pain and swelling:", "Stop and tell an adult", ["Play through it", "Hide it"], "Sharp means stop."),
  ]),
  V('concussion', 'Head Bump Warning Signs', '6-8', 'checklist.svg', [
    Q("Bumped your head in a game. Which is a warning sign?", "Headache, dizziness, confusion, throwing up or feeling foggy after a hit to the head.", "A warning sign:", "Dizzy or confused", ["Feeling totally normal", "Being hungry"], "Tell a coach or parent right away."),
    Q("Teammate hit their head and seems off. They should...", "Sit out and get checked by an adult. When in doubt, sit them out.", "They should:", "Sit out and tell an adult", ["Go right back in", "Walk it off alone"], "Brains need rest to heal."),
  ]),
], safety=[ADULT], sources=CDC("HEADS UP concussion signs"))

K('self.calm-breathing', 'Calm Down Fast', 'Box breathing, grounding, pause before reacting', 1, 'Calm corner pillow', 'Calm Master', 'Breathe in 4, hold 4, out 4.',
  'Practice run: Do one round of box breathing tonight before bed.', [
  V('box', 'Box Breathing', '1-2', 'checklist.svg', [
    T("Breathe in a box.", "In for 4, hold for 4, out for 4, hold for 4. Repeat a few times.", "Order the box", ["Breathe in for 4", "Hold for 4", "Breathe out for 4", "Hold again for 4"]),
    Q("When can you use box breathing?", "Before a test, a game, or any time you feel nervous or mad.", "Use it when:", "You feel nervous or mad", ["Only at the doctor", "Never in public"], "Nobody even notices you doing it."),
  ]),
  V('grounding', '5-4-3-2-1 Grounding', '3-5', 'checklist.svg', [
    T("Use your senses.", "Notice 5 things you see, 4 you can touch, 3 you hear, 2 you smell, 1 you taste.", "Order the senses", ["5 things you see", "4 things you can touch", "3 things you hear", "2 smells, 1 taste"]),
    Q("Why does grounding help?", "It pulls your attention to right now, which slows racing thoughts.", "Grounding works by:", "Focusing on right now", ["Ignoring everything", "Making you sleepy"], "Your senses anchor you."),
  ]),
  V('pause', 'Pause Before Reacting', '3-5', 'chat.svg', [
    Q("Your brother breaks your project. You're furious. First move?", "Take a 5-minute cool-down before you say or do anything.", "First move:", "Take a cool-down break", ["Yell and break his stuff", "Post about it"], "Calm brain, better choices."),
    Q("What do you say to leave for a minute?", "Try: 'I'm too mad to talk right now. I'll be back in 5.'", "Say:", "'I need 5 minutes, then let's talk.'", ["Nothing, slam the door", "'I'm never talking to you'"], "Pausing isn't quitting."),
  ]),
])

K('self.feelings', 'Name Your Feelings', 'More words than good or bad, and when to ask for help', 1, 'Feelings wheel', 'Feelings Pro', 'Name it to tame it.',
  'Check-in: Tell a family member one feeling word for your day at dinner tonight.', [
  V('name-it', 'Name the Feeling', '1-2', 'checklist.svg', [
    Q("You worked hard and your team lost. Best feeling word?", "Disappointed is more exact than just 'bad.' Exact words help you know what you need.", "Best word:", "Disappointed", ["Hungry", "Sleepy"], "Name it to tame it."),
    Q("Your stomach flips before a speech.", "That's nervous, or anxious. It's normal and it passes.", "That feeling is:", "Nervous", ["Bored", "Angry"], "Nerves mean you care."),
  ]),
  V('halt', 'The HALT Check', '3-5', 'checklist.svg', [
    Q("HALT stands for...", "Hungry, Angry, Lonely, Tired. Any of these can make a bad mood worse.", "HALT means:", "Hungry, Angry, Lonely, Tired", ["Hop, Act, Laugh, Talk", "Homework And Lots of Tests"], "Fix the H or T first: snack or rest."),
    Q("Cranky for no reason and skipped lunch. Try...", "A snack and some water first. Hunger fakes a bad mood.", "Try first:", "A snack and water", ["A fight", "More screens"], "Easy fixes first."),
  ]),
  V('ask-help', 'Ask a Trusted Adult', '3-5', 'chat.svg', [
    Q("You feel overwhelmed for days. Who do you tell?", "A trusted adult: a parent, teacher, school counselor or coach.", "Tell:", "A trusted adult", ["Nobody ever", "Only strangers online"], "Asking for help is strong."),
    Q("How can you start that talk?", "Try: 'Can I talk to you? I've been feeling really stressed lately.'", "Start with:", "'Can I talk to you? I've been stressed.'", ["Say nothing and hope", "Wait until it's an emergency"], "One sentence opens the door."),
  ]),
])

K('self.screen-balance', 'Screen Balance', 'Limits, better feeds and beating boredom', 2, 'Phone dock', 'Feed Boss', 'You run the feed.',
  'Feed clean: Mute or unfollow 3 accounts that make you feel worse.', [
  V('limits', 'Set Your Own Limits', '6-8', 'phone-screen.svg', [
    Q("Best way to stick to a screen limit?", "Use your phone's screen-time timer and phone-free zones like meals and bedtime.", "Stick to a limit with:", "A timer and phone-free zones", ["Willpower alone at 1 AM", "No plan"], "Make it automatic."),
    Q("Scrolling for an hour and feel worse.", "Notice it, put it down, do something real for 10 minutes.", "Feel worse after scrolling?", "Put it down, do something else", ["Scroll faster", "Buy something"], "Your mood is the signal."),
  ]),
  V('feed', 'Clean Up Your Feed', '6-8', 'phone-screen.svg', [
    Q("An account always makes you feel bad about yourself.", "Mute or unfollow it. You choose what's in your feed.", "Do this:", "Mute or unfollow", ["Keep watching more", "Compare harder"], "Your feed, your rules."),
    Q("Photos online usually show...", "Highlights, filters and edits, not real everyday life.", "Online photos usually show:", "Edited highlights", ["Everyday real life", "The full story"], "Don't compare your inside to their outside."),
  ]),
  V('boredom', 'Bored Without Scrolling', '3-5', 'checklist.svg', [
    Q("Bored. Instead of scrolling, try...", "Something with your hands or body: draw, build, shoot hoops, call a friend.", "Try:", "Draw, build or go outside", ["Scroll for 3 hours", "Nap all day"], "Boredom sparks ideas."),
    FORM("Make a bored list.", "Write 5 things you like to do without a screen.", 'Bored list', "Your bored list (stays on this device)",
      [('one', 'Idea 1', 'Draw a comic'), ('two', 'Idea 2', 'Ride my bike'), ('three', 'Idea 3', 'Build with LEGO')]),
  ]),
])

K('self.self-talk', 'Be Your Own Coach', 'Bounce back from mistakes and bad days', 2, 'Trophy shelf', 'Comeback Kid', 'Mistakes mean you\'re learning.',
  'Win log: Write down one small win every night for a week.', [
  V('self-talk', 'Positive Self-Talk', '3-5', 'chat.svg', [
    Q("You miss a shot. Which thought helps?", "'I'll get the next one. I'm still learning' helps you try again.", "Helpful thought:", "'I'm still learning. Next one.'", ["'I'm terrible at everything'", "'I quit'"], "Talk to yourself like a friend."),
    Q("Would you say 'you're so dumb' to a friend who made a mistake?", "No. Talk to yourself the way you'd talk to a friend.", "Talk to yourself:", "Like you'd talk to a friend", ["Meaner than to anyone", "Not at all"], "Kind and honest."),
  ]),
  V('small-wins', 'Celebrate Small Wins', '3-5', 'checklist.svg', [
    Q("You got a B after a C last time. That's...", "A win. Compare yourself to your old self, not to everyone else.", "B after a C is:", "A real win", ["Not worth noticing", "A failure"], "Progress counts."),
    Q("Who should you compare yourself to?", "Yesterday's you.", "Compare to:", "Yesterday's you", ["The best person online", "Your sibling"], "Your own path."),
  ]),
  V('reset', 'Reset After a Bad Day', '6-8', 'checklist.svg', [
    T("Bad day? Reset.", "Name what happened, forgive yourself, do one thing that helps, plan one small step for tomorrow.", "Order the reset", ["Name what went wrong", "Forgive yourself", "Do one thing that helps you feel better", "Plan one small step for tomorrow"]),
    Q("Tomorrow after a bad day is...", "A fresh start. One bad day doesn't decide who you are.", "Tomorrow is:", "A fresh start", ["Ruined too", "Already decided"], "Reset and go."),
  ]),
])

K('self.calm-kit', 'Build a Calm Kit', 'Playlist, worry list, gratitude log', 2, 'Headphones', 'Calm Builder', 'Tools ready before you need them.',
  'Kit build: Make a 5-song calm playlist and save it on a device you use.', [
  V('toolkit', 'Calm Toolkit', '3-5', 'paper-form.svg', [
    FORM("Build your calm kit.", "List what calms you down so it's ready on a tough day.", 'Calm kit', "Your calm kit (stays on this device)",
      [('songs', 'Calm songs', '3 songs that relax you'), ('place', 'Calm place', 'My room, the backyard'), ('person', 'Person to talk to', 'Mom, coach, best friend')]),
    Q("When do you build a calm kit?", "On a good day, so it's ready when a hard day comes.", "Build it:", "On a good day", ["Only mid-meltdown", "Never"], "Prep beats panic."),
  ]),
  V('worry-list', 'Worry List Before Bed', '6-8', 'paper-form.svg', [
    Q("Worries keep you awake. Try...", "Write them down with one next step each. Your brain can let go once it's on paper.", "Try:", "Write worries + one next step", ["Keep replaying them", "Check your phone"], "Paper holds it for you."),
    FORM("Tonight's worry list.", "Write a worry and one small thing you can do about it.", 'Worry list', "Your worry list (stays on this device)",
      [('worry', 'Worry', 'Science test Friday'), ('step', 'One small step', 'Study 20 minutes tomorrow')]),
  ]),
  V('gratitude', 'Gratitude Log', '6-8', 'paper-form.svg', [
    FORM("Three good things.", "Write three good things from today, even tiny ones.", 'Gratitude log', "Your gratitude log (stays on this device)",
      [('one', 'Good thing 1', 'Pizza for lunch'), ('two', 'Good thing 2', 'Friend made me laugh'), ('three', 'Good thing 3', 'Finished my project')]),
    Q("Why write good things down?", "It trains your brain to notice good stuff, which helps your mood over time.", "It helps by:", "Training your brain to notice good stuff", ["Making you famous", "Nothing"], "Small habit, big payoff."),
  ]),
])

K('self.tough-moments', 'Tough Moments', 'Saying no, losing well, test nerves', 2, 'Game controller', 'Steady', 'Win or lose, stay classy.',
  'Good sport: After your next game or match, shake hands or say "good game" whether you win or lose.', [
  V('say-no', 'Say No Kindly', '6-8', 'chat.svg', [
    Q("Friend asks you to help on a project, but your plate is full.", "Be kind and clear: 'I'd like to, but I can't this week.'", "Say:", "'I'd like to, but I can't this week.'", ["Say yes and burn out", "Ignore the text"], "No can be kind."),
    Q("Do you need a long excuse?", "No. A short, honest no is enough.", "Saying no needs:", "A short, honest answer", ["A ten-minute speech", "A lie"], "Keep it simple."),
  ]),
  V('lose-well', 'Lose Gracefully', '3-5', 'chat.svg', [
    Q("Your team just lost. What do you do?", "Shake hands, say good game, and save your feelings for later.", "After a loss:", "Shake hands, say good game", ["Throw your gear", "Blame the ref loudly"], "Classy beats salty."),
    Q("Later, what helps?", "Name what you'll practice for next time.", "Later:", "Pick one thing to practice", ["Quit the team", "Blame teammates"], "Losses teach."),
  ]),
  V('test-anxiety', 'Test Nerves', '6-8', 'checklist.svg', [
    Q("Night before a big test. Best plan?", "Quick review, pack your bag, and get real sleep. All-nighters hurt memory.", "The night before:", "Quick review and real sleep", ["Cram until 3 AM", "Panic scroll"], "Sleep locks in learning."),
    Q("Morning of, heart racing in your seat?", "Eat breakfast, do box breathing, start with a question you know.", "In the seat:", "Breathe and start with an easy one", ["Stare at the hardest question", "Leave"], "Easy win first."),
  ]),
])

K('self.doctor-visit', 'Doctor Visit Pro', 'Describe symptoms, prep questions, book a visit', 3, 'Clipboard', 'Health Captain', 'Where, how long, how bad.',
  'Checkup prep: Before your next checkup, write 2 questions with a parent to ask the doctor.', [
  V('symptoms', 'Describe Symptoms Clearly', '6-8', 'chat.svg', [
    Q("Doctor asks what's wrong. Best answer?", "Say where it hurts, how long, and how bad from 1 to 10.", "Best answer:", "'My throat, 3 days, about a 6 out of 10.'", ["'I feel bad.'", "'I don't know.'"], "Where, how long, how bad."),
    Q("Should you mention allergies?", "Yes. Always tell the doctor any allergies and conditions you have.", "Mention allergies?", "Always", ["Never", "Only if asked twice"], "It keeps treatment safe."),
  ]),
  V('checkup', 'Prep Checkup Questions', '6-8', 'paper-form.svg', [
    FORM("Write your questions.", "Doctors are rushed. A short list makes sure you ask what matters to you.", 'Checkup questions', "Your checkup questions (stays on this device)",
      [('q1', 'Question 1', 'Is it normal that...'), ('q2', 'Question 2', 'How can I...')]),
    Q("When do you write the questions?", "Before the visit, so you don't forget once you're there.", "Write them:", "Before the visit", ["After you leave", "Never"], "Bring the list."),
  ]),
  V('book', 'Book an Appointment by Phone', '9-12', 'chat.svg', [
    T("Booking call.", "Say who you are, why you're calling, have your insurance card ready, and repeat the time back.", "Order the call", ["Say your name and date of birth", "Say why you need a visit", "Have your insurance card ready", "Repeat the date and time back"]),
    Q("They offer a time that doesn't work.", "Ask: 'Do you have anything after 3 PM this week?'", "Say:", "'Do you have anything after 3 this week?'", ["Hang up", "Take it and skip it"], "Ask for what works."),
  ]),
], safety=[ADULT])

K('self.temperature', 'Sick Day Basics', 'Take your temp, rest and hydrate', 2, 'Thermometer', 'Sick Day Smart', 'Rest, fluids, tell an adult.',
  'Thermometer check: With a parent, find the digital thermometer at home and practice taking your temperature.', [
  V('thermometer', 'Take Your Temperature', '3-5', 'checklist.svg', [
    T("Digital thermometer under the tongue.", "Wait 15 minutes after eating, place under the tongue, lips closed, wait for the beep.", "Order the steps", ["Wait 15 min after eating or drinking", "Turn it on", "Under your tongue, lips closed", "Wait for the beep, read it"]),
    Q("About 100.4°F or higher usually means...", "A fever. Tell a parent so they can decide what to do.", "100.4°F or higher:", "A fever: tell a parent", ["Totally normal", "Run a mile"], "Clean the tip after."),
  ]),
  V('cold', 'Getting Over a Cold', '3-5', 'checklist.svg', [
    Q("Best thing for a common cold?", "Rest, fluids, and staying home so you don't spread it.", "For a cold:", "Rest, fluids, stay home", ["Sports practice", "Share your drink"], "Cover coughs with your elbow."),
    Q("Cold getting worse after a week, or trouble breathing?", "Tell a parent. They may call the doctor.", "Getting worse:", "Tell a parent", ["Ignore it", "Hide it"], "Worse signs need a check."),
  ]),
], safety=[ADULT], sources=CDC("fever and colds"))

K('self.rx-label', 'Read a Medicine Label', 'Your name, timing, refills, ask the pharmacist', 3, 'Pill organizer', 'Label Smart', 'Right person, right time, ask if unsure.',
  'Pharmacy question: Next pharmacy visit with a parent, ask the pharmacist one question about a prescription.', [
  V('label', 'Read the Prescription Label', '9-12', 'paper-form.svg', [
    Q("First thing to check on a prescription bottle?", "Your name. Medicine prescribed for someone else is never for you.", "Check first:", "That your name is on it", ["The bottle color", "The price"], "Never take someone else's prescription."),
    Q("The label says 'refills: 0.' That means...", "No more refills without asking the doctor for a new prescription.", "Refills 0 means:", "Ask the doctor for more", ["Unlimited refills", "Throw it out now"], "Call before you run out."),
  ]),
  V('pharmacist', 'Ask the Pharmacist', '9-12', 'chat.svg', [
    Q("Not sure how or when to take a prescription?", "Ask the pharmacist. Answering those questions is part of their job.", "Ask:", "The pharmacist", ["A random website", "A friend"], "It's free to ask."),
    Q("Doctor prescribed a full course, and you feel better halfway. Stop?", "Take it exactly as prescribed. Ask the doctor or pharmacist before stopping early.", "Feel better early:", "Follow the prescription, ask before stopping", ["Stop and save the rest", "Give leftovers to a friend"], "Stopping early can let the illness come back."),
  ]),
], safety=["Only take medicine with a parent or as your doctor directs."], requires=['self.doctor-visit'], sources=gov('FDA - Medication Labels', 'https://www.fda.gov/drugs', 'reading labels, asking the pharmacist'))

K('self.health-info', 'Your Health File', 'Allergies, contacts, records in one place', 2, 'Health folder', 'Record Keeper', 'Know it before you need it.',
  'Health file: With a parent, write down your allergies, doctor and emergency contacts.', [
  V('my-info', 'Know Your Allergies + Conditions', '6-8', 'paper-form.svg', [
    FORM("Your health card.", "Write what any doctor or nurse would need to know about you.", 'Health card', "Your health card (stays on this device)",
      [('allergies', 'Allergies', 'None, or list them'), ('conditions', 'Conditions', 'Ask a parent'), ('doctor', 'Doctor name + phone', 'Dr. ...')]),
    Q("Why know your own allergies?", "So you can tell a nurse or coach when a parent isn't there.", "Know them so you can:", "Tell an adult when parents aren't around", ["Brag", "Skip school"], "You're your own first advocate."),
  ]),
  V('contacts', 'Emergency Contacts List', '6-8', 'paper-form.svg', [
    FORM("Emergency contacts.", "Two adults you can reach, plus your doctor.", 'Emergency contacts', "Your emergency contacts (stays on this device)",
      [('c1', 'Contact 1', 'Name + phone'), ('c2', 'Contact 2', 'Name + phone'), ('doc', 'Doctor', 'Name + phone')]),
    Q("Where else should these numbers live?", "Written on paper in your backpack too. Phones die.", "Also keep them:", "On paper in your backpack", ["Nowhere else", "Only in your head"], "Paper never runs out of battery."),
  ]),
  V('records', 'Keep Records Organized', '9-12', 'checklist.svg', [
    Q("Vaccination and health records: who keeps them now?", "Usually your parents. Ask them to show you where, so you know when you're older.", "Health records live:", "With your parents, ask where", ["Nowhere", "On social media"], "You'll need them for school, jobs and travel."),
    Q("Some first-aid supplies and sunscreen expire. Check...", "The dates once a year and replace expired items.", "Check dates:", "About once a year", ["Never", "Every hour"], "Expired items may not work."),
  ]),
])

K('self.insurance-care', 'Where to Get Care', 'Insurance card, urgent care vs ER vs doctor', 3, 'Insurance card', 'Care Navigator', 'Life threat? 911. Not urgent? Your doctor.',
  'Card look: With a parent, look at your family\'s insurance card and find the member ID.', [
  V('card', 'Read an Insurance Card', '9-12', 'paper-form.svg', [
    Q("The member ID on an insurance card...", "Identifies you to the insurance company. Offices ask for it when you check in.", "Member ID:", "Identifies you to the insurer", ["Is your phone number", "Is your school ID"], "Keep a photo of the card."),
    Q("A copay is...", "A set amount you pay at a visit, like $25, printed on many cards.", "A copay:", "A set amount you pay per visit", ["What the doctor pays you", "Free money"], "Costs vary by plan."),
  ]),
  V('where', 'Urgent Care vs ER vs Doctor', '9-12', 'checklist.svg', [
    Q("Chest pain or trouble breathing?", "Call 911 or go to the ER. Those can be life-threatening.", "Trouble breathing:", "911 or the ER", ["Wait a week", "Book a checkup next month"], "Life threats go to the ER."),
    Q("Ankle sprain on a Saturday, can walk a little.", "Urgent care handles non-life-threatening problems when your doctor is closed.", "Saturday sprain:", "Urgent care", ["The ER for sure", "Ignore it"], "Your doctor for checkups and ongoing stuff."),
  ]),
], requires=['self.doctor-visit'])

K('self.reliable-info', 'Trusted Health Info', 'Spot real health facts online', 2, 'Library card', 'Fact Finder', 'Check .gov, not TikTok.',
  'Source check: Find one health fact on MedlinePlus or CDC and share it with a parent.', [
  V('sources', 'Find Reliable Health Info', '6-8', 'phone-screen.svg', [
    Q("Which source is most trustworthy for health facts?", "Government and medical sites like CDC, MedlinePlus and NIH are written and checked by experts.", "Most trustworthy:", "MedlinePlus or CDC", ["A random video", "An ad selling a pill"], "Check who wrote it."),
    Q("A post says one drink cures everything.", "Big promises and 'miracle cures' are red flags. Ask a doctor.", "Miracle cure claims:", "Red flag", ["Definitely true", "Share it fast"], "If it sounds too good, it isn't true."),
  ]),
], sources=MEDLINE("evaluating health information"))

K('self.protect', 'Protect Your Body', 'Safe storage, eye and ear protection', 2, 'Earplugs', 'Body Guard', 'Loud? Earplugs. Flying bits? Goggles.',
  'Protection check: Find earplugs or safety glasses at home and know where they are.', [
  V('ears-eyes', 'Eye + Ear Protection', '3-5', 'checklist.svg', [
    Q("Loud concert or fireworks. Protect your ears with...", "Earplugs. Loud noise can damage hearing for good.", "Use:", "Earplugs", ["Nothing", "Turn it up louder"], "Hearing doesn't grow back."),
    Q("Watching someone use a leaf blower or mower?", "Stand back and wear safety glasses if you're close. Debris flies.", "Wear:", "Safety glasses and stand back", ["Sunglasses only", "Nothing"], "Eyes are worth protecting."),
  ]),
  V('storage', 'Medicine Away From Little Kids', '6-8', 'checklist.svg', [
    Q("Where should medicines and vitamins be kept?", "Up high, closed, out of reach and sight of little kids.", "Store medicines:", "Up high, out of reach", ["On the coffee table", "In a kid's backpack"], "Some look like candy to toddlers."),
    Q("Little kid got into medicine?", "Tell an adult right away and call Poison Help: 1-800-222-1222.", "Call:", "Poison Help, 1-800-222-1222", ["Nobody", "Wait and see"], "Fast help matters."),
  ]),
], sources=CDC("safe medicine storage; Poison Help line"))
print('self written')
