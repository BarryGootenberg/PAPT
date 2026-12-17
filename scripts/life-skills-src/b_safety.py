import sys; sys.path.insert(0, '/home/claude/gen')
from lsgen import *
READY = lambda u: gov('Ready.gov (FEMA)', 'https://www.ready.gov', u)
NWS = lambda u: gov('National Weather Service', 'https://www.weather.gov', u)
FTC = lambda u: gov('FTC Consumer Advice', 'https://consumer.ftc.gov', u)
CISA = lambda u: gov('CISA - Secure Our World', 'https://www.cisa.gov/secure-our-world', u)
NHTSA = lambda u: gov('NHTSA', 'https://www.nhtsa.gov', u)
CDC = lambda u: gov('CDC', 'https://www.cdc.gov', u)
ADULT = "Tell a trusted adult right away."

# ---------------- stars on skills already live
add_stars('safety.safe-adults', [
  V('neighbor-landmarks', 'Safe Neighbor + Landmarks', '3-5', 'checklist.svg', [
    Q("Locked out, parents not answering. Where do you go?", "A safe neighbor your family picked ahead of time.", "Go to:", "The safe neighbor your family chose", ["Any house with lights on", "Wander around"], "Pick one with your parents now."),
    Q("Calling for help, you need to say where you are.", "Know your street plus the nearest main cross-street and a landmark, like a school or gas station.", "Best way to describe where you are:", "Street + nearest cross-street + landmark", ["'Near some trees'", "'I don't know'"], "Landmarks help helpers find you."),
  ]),
])
add_stars('safety.address-phone', [
  V('backup-contact', 'Backup Out-of-Town Contact', '3-5', 'paper-form.svg', [
    Q("Why have a contact who lives out of state?", "After a big storm, local phone lines jam. A far-away relative can pass messages for the family.", "An out-of-state contact:", "Can pass messages when local lines jam", ["Is just for birthdays", "Isn't needed"], "Texts often get through when calls don't."),
    FORM("Memorize a backup number.", "Write it here, then practice it until you know it without looking.", 'Backup contact', "Backup contact (stays on this device)",
      [('name', 'Name', 'Aunt / Uncle / Grandparent'), ('phone', 'Phone', '(555) 555-0100')]),
  ]),
])
add_stars('safety.fire-escape', [
  V('hot-door', 'Hot Door + Stop, Drop, Roll', '3-5', 'checklist.svg', [
    Q("Fire alarm at night. Before opening your bedroom door?", "Feel the door with the back of your hand. If it's hot, use your other way out.", "Before opening the door:", "Feel it with the back of your hand", ["Yank it open", "Hide under the bed"], "A hot door means fire behind it."),
    T("Clothes on fire?", "Stop where you are, drop to the ground, cover your face, roll until it's out.", "Order the moves", ["Stop", "Drop to the ground", "Cover your face", "Roll until it's out"]),
  ]),
])
add_stars('safety.online-privacy', [
  V('2fa', '2FA + Password Manager', '6-8', 'phone-screen.svg', [
    Q("Two-factor authentication (2FA) means...", "A second step, like a code on your phone, so a stolen password alone can't get in.", "2FA adds:", "A second check, like a code", ["A second password that's the same", "Nothing"], "Turn it on for email and games."),
    Q("Same password everywhere?", "One leak unlocks everything. A password manager makes a different strong password for every site.", "Better plan:", "A password manager, unique passwords", ["One password for all", "Password on a sticky note on the screen"], "Ask a parent to set one up."),
  ]),
])
add_stars('safety.scam-spotting', [
  V('popups-urls', 'Fake Pop-Ups + Look-Alike Links', '6-8', 'phone-screen.svg', [
    Q("A pop-up says 'Virus found! Call this number now!'", "Real companies don't do that. Close the tab and tell an adult. Never call.", "Scary pop-up:", "Close it, tell an adult", ["Call the number", "Pay to fix it"], "Fake tech support is a scam.", st='warning'),
    Q("Which link is fake?", "Look for misspellings: 'arnazon' instead of 'amazon' is a trick.", "Fake link:", "arnazon.com/login", ["amazon.com", "irs.gov"], "Type addresses yourself.", st='message'),
  ]),
  V('deepfake', 'Fake Voice Calls', '9-12', 'phone-screen.svg', [
    Q("A call sounds like your cousin: 'I'm in trouble, send money, don't tell anyone.'", "Voices can be faked with AI. Hang up and call the person back on their real number.", "Do this:", "Hang up, call them back directly", ["Send money fast", "Keep it secret"], "'Don't tell anyone' is a red flag.", st='warning'),
    Q("Best family defense?", "Agree on a secret family code word for real emergencies.", "Family defense:", "A secret code word", ["Answer every unknown call", "Post the code online"], "Scammers won't know it.", st='safe'),
  ]),
])
add_stars('safety.water-safety', [
  V('boats-piers', 'Boats, Piers + Jetties', '3-5', 'pool.svg', [
    Q("Where should swimmers stay at the beach?", "Away from boats, piers and jetties, where currents get strong and boats can't see you.", "Swim:", "Away from piers and boats", ["Under the pier", "Next to the jetty rocks"], "Swim near a lifeguard.", st='pool-view'),
    Q("Why avoid jetties?", "Strong currents form along them and rocks are slippery and sharp.", "Jetties have:", "Strong currents and sharp rocks", ["Calm safe water", "Lifeguards"], "Stay clear.", st='rip-view'),
  ]),
])
add_stars('safety.hurricane-kit', [
  V('docs-water', 'Documents + Boil-Water Notice', '6-8', 'checklist.svg', [
    Q("Important papers in a hurricane?", "Copies of IDs, insurance and records go in a waterproof pouch or a phone photo backup.", "Keep documents:", "In a waterproof pouch, plus photos", ["In a paper bag", "Nowhere"], "Floods ruin paper."),
    Q("After a storm, a 'boil water' notice is issued.", "Tap water may be unsafe. Use bottled water, or boil water as officials direct before drinking.", "Boil-water notice:", "Use bottled or boiled water", ["Drink tap water like normal", "Ignore it"], "Brushing teeth counts too."),
  ]),
])
add_stars('safety.power-outage', [
  V('power-line', 'Downed Power Line', '6-8', 'checklist.svg', [
    Q("A power line is down on your street.", "Stay far away, at least 35 feet, and keep others away. Call 911.", "Downed line:", "Stay far away and call 911", ["Poke it with a stick", "Step over it"], "Treat every line as live."),
    Q("A downed line is touching a puddle near you.", "Water carries electricity. Stay out of the water and back away.", "Line in a puddle:", "Stay out of the water", ["Splash through quickly", "Touch to test it"], "Electricity travels through water."),
  ]),
])

# ---------------- new skills
K('safety.street-smart', 'Street Smart', 'Crosswalks, eye contact, ears open', 1, 'Crosswalk sign', 'Street Pro', 'See the driver, be seen.',
  'Walk check: On your next walk with a parent, show them how you cross at the crosswalk.', [
  V('cross', 'Cross Safely', '1-2', 'checklist.svg', [
    T("Crossing the street.", "Use the crosswalk, stop at the curb, look left, right, left, and make eye contact with drivers.", "Order the crossing", ["Go to the crosswalk", "Stop at the curb", "Look left, right, left", "Make eye contact, then walk"]),
    Q("Why make eye contact with a driver?", "So you know they actually see you before you step out.", "Eye contact means:", "The driver sees you", ["You're being rude", "You can walk without looking"], "No eye contact, no step."),
  ]),
  V('no-sidewalk', 'No Sidewalk?', '1-2', 'checklist.svg', [
    Q("No sidewalk. Which side of the road?", "Walk facing traffic so you can see cars coming at you.", "Walk:", "Facing traffic", ["With your back to traffic", "In the middle"], "See them, step aside."),
    Q("Walking at dusk?", "Wear bright colors or a light so drivers spot you.", "At dusk wear:", "Bright colors or a light", ["All black", "Nothing special"], "Be seen."),
  ]),
  V('ears-open', 'Ears Open Near Traffic', '3-5', 'checklist.svg', [
    Q("Headphones while crossing?", "Take one out or pause near traffic. You need to hear cars, horns and bikes.", "Near traffic:", "One ear free or paused", ["Max volume", "Noise canceling on"], "Ears are safety gear."),
    Q("Texting while walking across a street?", "Phone down until you're across.", "Crossing:", "Phone down", ["Keep texting", "Video call"], "Heads up."),
  ]),
], sources=NHTSA("pedestrian safety"))

K('safety.bike-road', 'Ride the Road', 'Hand signals, driveways, lights at night', 2, 'Bike light', 'Road Rider', 'Signal, scan, be seen.',
  'Signal practice: With a parent, practice all three hand signals on a quiet street.', [
  V('signals', 'Bike Hand Signals', '3-5', 'checklist.svg', [
    Q("Left arm straight out means...", "Left turn.", "Left arm straight out:", "Turning left", ["Stopping", "Hi!"], "Signal before you turn."),
    Q("Left arm bent down, palm back, means...", "Stopping or slowing.", "Arm bent down:", "Stopping", ["Turning right", "Speeding up"], "Right turn: left arm bent up or right arm straight out."),
  ]),
  V('driveways', 'Watch for Driveways', '3-5', 'checklist.svg', [
    Q("A car is backing out of a driveway ahead.", "Drivers backing out often can't see bikes. Slow down, make eye contact, be ready to stop.", "Car backing out:", "Slow down, be ready to stop", ["Speed past behind it", "Ring the bell and keep going"], "Assume they can't see you."),
    Q("Ride with traffic or against it?", "With traffic, on the right side, in a straight line.", "Ride:", "With traffic, on the right", ["Against traffic", "Weaving"], "Be predictable."),
  ]),
  V('night', 'Lights + Reflectors', '3-5', 'checklist.svg', [
    Q("Riding at dusk. Bike needs...", "A white front light, a red rear light or reflector, and bright clothes.", "Bike at dusk needs:", "Front white light, rear red light", ["Nothing", "Sunglasses"], "Lights make you visible from far."),
    Q("Best clothes for a night ride?", "Bright or reflective, so headlights bounce off you.", "Wear:", "Reflective gear", ["Dark hoodie", "Camo"], "Shine back at drivers."),
  ]),
], requires=['safety.bike-helmet'], sources=NHTSA("bicycle safety"))

K('safety.critters', 'Critters + Plants', 'Dogs, bees and itchy plants', 1, 'Field guide', 'Nature Smart', 'Freeze, back away, don\'t swat.',
  'Yard walk: With a parent, check your yard or park for poison ivy and learn what it looks like.', [
  V('dog', 'Unknown Dog', '1-2', 'checklist.svg', [
    Q("A loose dog runs toward you.", "Stand still like a tree: arms at your sides, look down, stay quiet. Don't run.", "Do this:", "Be a tree: still, quiet, look down", ["Run away fast", "Stare and yell"], "Running makes dogs chase."),
    Q("Want to pet someone's dog?", "Ask the owner first, then let the dog sniff your hand.", "Before petting:", "Ask the owner", ["Just grab it", "Hug it right away"], "Every dog is different."),
  ]),
  V('bees', 'Bee or Wasp Nearby', '1-2', 'checklist.svg', [
    Q("A wasp buzzes around you.", "Stay calm and walk away slowly. Swatting makes stings more likely.", "Do this:", "Calm, walk away slowly", ["Swat it hard", "Scream and flail"], "Calm beats swatting."),
    Q("Stung and your face swells or it's hard to breathe?", "Get an adult and call 911 right away. That can be an allergic reaction.", "Swelling or trouble breathing:", "Adult + 911 now", ["Wait it out", "Hide it"], "Allergic reactions need fast help."),
  ]),
  V('poison-ivy', 'Leaves of Three', '3-5', 'checklist.svg', [
    Q("'Leaves of three, let it be' warns about...", "Poison ivy, which has leaf clusters of three. Poison oak and sumac also cause itchy rashes.", "Leaves of three means:", "Poison ivy: don't touch", ["A safe snack", "Four-leaf clover"], "Wash skin soon if you touch it."),
    Q("Brushed against poison ivy?", "Wash skin and clothes with soap and water soon, and tell an adult.", "After touching it:", "Wash with soap and water", ["Scratch it", "Rub it on your face"], "The plant oil spreads."),
  ]),
], sources=CDC("poisonous plants, insects"))

K('safety.heat', 'Beat the Heat', 'Florida heat: spot trouble, cool down fast', 2, 'Cooling towel', 'Heat Smart', 'Shade, water, rest.',
  'Practice plan: Pack a full water bottle and a towel for your next outdoor practice or game.', [
  V('signs', 'Heat Exhaustion vs Heat Stroke', '3-5', 'checklist.svg', [
    Q("Heavy sweating, dizzy, tired, headache after hours in the sun.", "Those are heat exhaustion signs. Get to shade, cool off, drink water, and tell an adult.", "Those signs mean:", "Heat exhaustion: cool down now", ["You need to run more", "Nothing"], "Stop before it gets worse."),
    Q("Very hot skin, confused or passing out.", "That can be heat stroke, an emergency. Call 911 and cool the person right away.", "Hot skin and confused:", "Call 911", ["Give them a soda and leave", "Keep playing"], "Heat stroke is life-threatening."),
  ]),
  V('cool-down', 'Cool Down Fast', '3-5', 'checklist.svg', [
    T("Too hot outside.", "Get to shade or AC, loosen clothes, put cool wet cloths on your neck, sip water.", "Order the cool-down", ["Get to shade or AC", "Loosen tight clothes", "Cool wet cloth on neck and wrists", "Sip cool water"]),
    Q("Humid Florida practice. When should you drink?", "Before, during and after: small sips every 15 to 20 minutes, even before you feel thirsty.", "Drink:", "Before, during and after", ["Only when dizzy", "Never during practice"], "Thirst comes late."),
  ]),
], safety=[ADULT], sources=CDC("heat-related illness"))

K('safety.fire-pro', 'Fire Pro', 'Alarms, extinguishers and a second-floor plan', 3, 'Fire extinguisher', 'Fire Pro', 'Pull, Aim, Squeeze, Sweep.',
  'Extinguisher hunt: With a parent, find every fire extinguisher at home and check its gauge.', [
  V('co-alarm', 'CO Alarm vs Smoke Alarm', '6-8', 'checklist.svg', [
    Q("Carbon monoxide (CO) is dangerous because...", "You can't see or smell it. Only a CO alarm can warn you.", "CO is dangerous because:", "You can't see or smell it", ["It smells like smoke", "It's bright red"], "Know what your CO alarm sounds like."),
    Q("CO alarm goes off.", "Get everyone outside to fresh air and call 911.", "CO alarm:", "Everyone outside, call 911", ["Open a window and go back to sleep", "Unplug the alarm"], "Get out first."),
  ]),
  V('pass', 'Use an Extinguisher: PASS', '9-12', 'checklist.svg', [
    T("PASS.", "Pull the pin, aim at the base of the fire, squeeze the handle, sweep side to side.", "Order PASS", ["Pull the pin", "Aim at the base", "Squeeze the handle", "Sweep side to side"]),
    Q("When should you NOT fight a fire?", "If it's bigger than a small trash can, spreading, or your way out is blocked. Get out and call 911.", "Don't fight it if:", "It's spreading or blocks your exit", ["It's tiny and contained", "An adult says it's small and safe"], "Your life beats any stuff."),
  ]),
  V('second-floor', 'Second-Floor Escape Plan', '9-12', 'checklist.svg', [
    Q("Bedroom upstairs. If the stairs are blocked?", "A tested escape ladder at the window, set up and practiced with your parents.", "Upstairs backup exit:", "A practiced escape ladder", ["Jump without a plan", "Hide in the closet"], "Practice it in daylight with a parent."),
    Q("Where does the family meet outside?", "One meeting spot everyone knows, like the mailbox or a neighbor's tree.", "Meet:", "One set spot outside", ["Back inside", "Anywhere"], "Then call 911 from outside."),
  ]),
], hazards=['heat'], safety=["Get out first. Only fight tiny fires.", "Practice escape ladders with a parent."], requires=['safety.fire-escape'], sources=gov('U.S. Fire Administration', 'https://www.usfa.fema.gov', 'extinguishers, CO alarms, escape plans'))

K('safety.storm-smart', 'Storm Smart', 'Tornado alerts, safe rooms, flooded roads', 2, 'Weather radio', 'Storm Ready', 'Turn around, don\'t drown.',
  'Safe room: With your family, pick the safest interior room in your home for severe wind.', [
  V('tornado', 'Tornado Watch vs Warning', '3-5', 'checklist.svg', [
    Q("Tornado WATCH means...", "Conditions could make a tornado. Be ready and keep an eye on alerts.", "A watch means:", "Be ready, one could form", ["A tornado is here now", "All clear"], "Watch = watch out."),
    Q("Tornado WARNING means...", "One is spotted or on radar. Go to your safe room now.", "A warning means:", "Take shelter now", ["Go outside to look", "Nothing to worry about"], "Warning = act now."),
  ]),
  V('safe-room', 'The Safest Room', '3-5', 'checklist.svg', [
    Q("Safest spot in severe wind?", "A small interior room on the lowest floor with no windows, like a closet or bathroom.", "Shelter in:", "An interior room, no windows", ["By the big window", "The garage"], "Put walls between you and the storm."),
    Q("Why stay away from windows in big storms?", "Wind can break glass and throw it.", "Avoid windows because:", "Glass can break and fly", ["The view is boring", "They're cold"], "Interior rooms are safer."),
  ]),
  V('flood', 'Turn Around, Don\'t Drown', '3-5', 'checklist.svg', [
    Q("Water covers the road ahead.", "Turn around. Just 6 inches of moving water can knock you down; about a foot can float a car.", "Water over the road:", "Turn around", ["Drive or walk through fast", "Test it with your feet"], "You can't tell how deep it is."),
    Q("Flood water may also hide...", "Holes, sharp stuff, and live electrical wires.", "Flood water can hide:", "Holes and live wires", ["Nothing", "Treasure"], "Stay out of it."),
  ]),
], sources=NWS("tornado watch vs warning, Turn Around Don't Drown"))

K('safety.car-ready', 'Car Ready', 'Emergency kit, fender benders, roadside help', 4, 'Car emergency kit', 'Road Ready', 'Safe spot, hazards on, call.',
  'Kit check: With a parent, check what\'s in your family car\'s emergency kit.', [
  V('kit', 'Car Emergency Kit', '9-12', 'checklist.svg', [
    Q("Which belongs in a car emergency kit?", "Water, a blanket, a flashlight, jumper cables, a first-aid kit and a phone charger.", "Pack:", "Water, flashlight, jumper cables", ["Only snacks", "Nothing"], "Check it twice a year."),
    Q("Florida car kit extra?", "Extra water and sun protection. Cars get dangerously hot.", "Florida extra:", "Extra water", ["Snow chains", "Ice scraper"], "Heat is the big risk here."),
  ]),
  V('fender-bender', 'Minor Fender Bender', '9-12', 'checklist.svg', [
    T("Small crash, nobody hurt.", "Move to a safe spot if you can, hazards on, check for injuries, then call for help.", "Order the steps", ["Check that everyone is okay", "Hazards on, move to safety if you can", "Call 911 if anyone's hurt, or a parent", "Photos and swap insurance info"]),
    Q("Busy highway, car won't move. Get out?", "Usually stay buckled inside with hazards on unless there's fire or danger, and call for help.", "On a busy highway:", "Stay buckled with hazards on and call", ["Walk along the highway", "Stand behind the car"], "Traffic is the danger."),
  ]),
  V('roadside', 'Call for Roadside Help', '9-12', 'chat.svg', [
    Q("Flat tire, nobody hurt. Who do you call?", "A parent or a roadside service like AAA. 911 is for injuries or danger.", "Call:", "A parent or roadside service", ["Nobody", "911 for a flat with no danger"], "Know your plan before you drive."),
    Q("What do they need to know?", "Where you are: road name, direction and nearest exit or mile marker.", "Tell them:", "Road, direction, nearest exit", ["'Somewhere on a road'", "Your favorite song"], "Mile markers help."),
  ]),
], sources=READY("car emergency kit"))

K('safety.home-hazards', 'Home Hazards', 'Broken glass and overflowing toilets', 1, 'Cardboard dustpan', 'Mess Handler', 'Shoes on. Valve off.',
  'Valve find: With a parent, find the water valve behind each toilet in your home.', [
  V('glass', 'Broken Glass', '3-5', 'checklist.svg', [
    T("Glass broke on the floor.", "Shoes on, keep pets and little kids away, sweep big pieces, wipe tiny bits with a damp paper towel.", "Order the cleanup", ["Put shoes on", "Keep pets and kids away", "Sweep big pieces carefully", "Wipe tiny bits with a damp paper towel"]),
    Q("Where does broken glass go?", "Wrapped in newspaper or in a box, taped, so nobody gets cut taking out the trash.", "Throw glass away:", "Wrapped or boxed", ["Loose in a bag", "Recycling bin"], "Tell an adult."),
  ]),
  V('toilet-valve', 'Overflowing Toilet', '3-5', 'toilet.svg', [
    Q("Toilet water is rising toward the top!", "Turn the small valve behind the toilet clockwise to shut off the water.", "Stop the water:", "Turn the valve behind it clockwise", ["Flush again", "Run out of the room"], "Righty-tighty.", st='clogged'),
    Q("Water stopped. Now?", "Tell an adult, then plunge or call for help.", "Then:", "Tell an adult", ["Hide it", "Flush again"], "Clean up with gloves.", st='sealed'),
  ]),
])

K('safety.device-lock', 'Lock Your Devices', 'Passcodes, updates, signing out', 2, 'Lock screen', 'Locked Down', 'Lock it, update it, sign out.',
  'Device check: Make sure your phone or tablet has a passcode and the latest update.', [
  V('passcode', 'Passcode + Biometrics', '3-5', 'phone-screen.svg', [
    Q("Best lock for your phone?", "A passcode plus face or fingerprint unlock.", "Best lock:", "Passcode plus face or fingerprint", ["No lock", "1234"], "Lock it before you lose it."),
    Q("Share your passcode with friends?", "Only with your parents.", "Share passcodes with:", "Only your parents", ["Your whole class", "Online friends"], "Friends change."),
  ]),
  V('updates', 'Install Updates', '6-8', 'phone-screen.svg', [
    Q("Why install software updates?", "Updates patch security holes hackers use.", "Updates:", "Patch security holes", ["Slow you down on purpose", "Delete your games"], "Turn on auto-updates."),
    Q("Update popped up from a random website?", "Only update from your device's real settings or official app store.", "Update from:", "Your device settings or app store", ["A pop-up on a website", "A text link"], "Fake updates carry malware."),
  ]),
  V('sign-out', 'Sign Out of Shared Computers', '6-8', 'phone-screen.svg', [
    Q("Done on a school library computer.", "Sign out of every account and close the browser.", "When done:", "Sign out and close the browser", ["Just walk away", "Leave it logged in for a friend"], "Next user can't get into your stuff."),
    Q("Browser asks 'Save password?' on a shared computer.", "Say Never.", "Answer:", "Never", ["Save it", "Save it for everyone"], "Shared computers aren't yours."),
  ]),
], sources=CISA("passcodes, updates"))

K('safety.app-smart', 'App Smart', 'Permissions, location, real stores, random USBs', 2, 'App shield', 'App Guard', 'Why does it need that?',
  'Permission check: With a parent, check which apps on your phone can see your location.', [
  V('permissions', 'Check App Permissions', '6-8', 'phone-screen.svg', [
    Q("A flashlight app wants your contacts.", "It doesn't need them. Deny it and think about deleting the app.", "Flashlight wants contacts:", "Deny it", ["Allow everything", "Give it your passwords"], "Ask: why does it need that?", st='warning'),
    Q("Where do you get apps?", "Only from the official app store, never random download links.", "Get apps from:", "The official app store", ["A random website", "A link in a text"], "Random downloads can carry malware.", st='safe'),
  ]),
  V('location', 'Location Sharing', '6-8', 'phone-screen.svg', [
    Q("Which apps should know your location?", "Only ones that need it, like maps, and family-sharing your parents set up.", "Share location with:", "Only apps that need it", ["Every app always", "Strangers online"], "Turn it off in photo settings too."),
    Q("Photos can carry hidden location data. Before posting...", "Turn off location in your camera settings.", "Fix:", "Turn off camera location", ["Post your address", "Nothing"], "Photos can reveal where you live."),
  ]),
  V('usb', 'Found a USB Drive?', '9-12', 'checklist.svg', [
    Q("You find a USB drive in the parking lot.", "Never plug it in. Found drives can carry malware. Turn it in to an adult or office.", "Found USB:", "Don't plug it in, turn it in", ["Plug it in to see whose it is", "Plug it into a school computer"], "Curiosity is the trap."),
    Q("Why would someone leave a USB drive around?", "Some attackers drop infected drives hoping someone plugs them in.", "Dropped drives can be:", "Traps loaded with malware", ["Always just lost", "Free gifts"], "Not worth the risk."),
  ]),
], sources=CISA("app permissions, unknown USB drives"))

K('safety.wifi-backup', 'Wi-Fi + Backups', 'Public Wi-Fi risks and never losing your files', 2, 'Cloud backup', 'Backup Boss', 'Two copies, two places.',
  'Backup day: With a parent, back up your photos and school files to the cloud or a drive.', [
  V('public-wifi', 'Public Wi-Fi', '6-8', 'phone-screen.svg', [
    Q("Open café Wi-Fi. Log in to a bank account?", "No. Others on open Wi-Fi can sometimes snoop. Save banking for home or cellular data.", "On open Wi-Fi:", "Skip banking and passwords", ["Bank away", "Share files with everyone"], "Use cellular for sensitive stuff."),
    Q("Two networks: 'CoffeeShop' and 'Free Coffee WiFi!!'", "Ask staff which one is real. Fake hotspots copy real names.", "Do this:", "Ask staff which is real", ["Pick the one with more !!", "Join both"], "Fakes look friendly."),
  ]),
  V('backup', 'Back Up Your Stuff', '6-8', 'checklist.svg', [
    Q("Best backup plan for photos and school work?", "Two copies in two places, like the cloud plus a drive.", "Back up to:", "Cloud plus a drive", ["Nowhere", "Only the phone"], "Phones break and get lost."),
    Q("How often should your phone back up?", "Automatically, at least weekly. Turn on auto-backup.", "Back up:", "Automatically, at least weekly", ["Once ever", "Never"], "Set it and forget it."),
  ]),
], sources=CISA("public Wi-Fi, backups"))

K('safety.social-privacy', 'Social Media Smart', 'Privacy settings, footprint, fake giveaways', 3, 'Private profile', 'Profile Pro', 'Private by default.',
  'Privacy check: With a parent, check the privacy settings on one app you use.', [
  V('settings', 'Privacy Settings', '6-8', 'phone-screen.svg', [
    Q("Best default for a teen account?", "Private, so only approved friends see your posts.", "Set your account to:", "Private", ["Public to everyone", "Share your location"], "You approve who sees you."),
    Q("Should your profile show your school and town?", "No. It helps strangers find you in real life.", "Show your school?", "No", ["Yes, plus your schedule", "Only your address"], "Keep it vague."),
  ]),
  V('footprint', 'Your Digital Footprint', '9-12', 'phone-screen.svg', [
    Q("Can colleges and employers see old public posts?", "Often yes. What you post can stick around for years.", "Old public posts:", "Can be found years later", ["Vanish forever", "Are always private"], "Post like your future boss is watching."),
    Q("Before you post, ask...", "Would I be okay with a teacher, grandparent or future boss seeing this?", "Ask:", "Would I be okay if anyone saw this?", ["Will it go viral?", "Nothing"], "Pause before posting."),
  ]),
  V('giveaways', 'Fake Giveaways + Clone Accounts', '6-8', 'phone-screen.svg', [
    Q("A 'famous creator' DMs: 'You won! Pay shipping to claim.'", "That's a scam. Real giveaways don't make you pay. Clone accounts copy real names.", "Winner DM asking for money:", "Scam: ignore and report", ["Pay the fee", "Send your address"], "Check the real verified account.", st='warning'),
    Q("How do you spot a clone account?", "New account, few posts, slightly misspelled name, asking for money or info.", "Clone signs:", "Misspelled name and asks for money", ["Long history and verified", "Never DMs"], "When in doubt, don't.", st='message'),
  ]),
], requires=['safety.online-privacy'], sources=FTC("social media scams"))

K('safety.cyberbullying', 'Handle Cyberbullying', 'Screenshot, block, report, tell', 2, 'Block button', 'Shield Up', 'Don\'t reply. Screenshot. Tell.',
  'Know the tools: With a parent, find the block and report buttons on one app you use.', [
  V('steps', 'Screenshot, Block, Report, Tell', '3-5', 'phone-screen.svg', [
    T("Someone's sending mean messages.", "Don't reply. Screenshot it, block them, report it, and tell a trusted adult.", "Order the steps", ["Don't reply", "Screenshot it", "Block and report", "Tell a trusted adult"], st='warning'),
    Q("Why screenshot before blocking?", "It saves proof for adults, the school or the app.", "Screenshots:", "Save proof", ["Make it worse", "Are illegal"], "Then block.", st='safe'),
  ]),
  V('upstander', 'Help Someone Being Bullied', '6-8', 'phone-screen.svg', [
    Q("A group chat is piling on a classmate.", "Don't join in. Message them something kind privately and report it or tell an adult.", "Best move:", "Support them privately and report", ["Add a laughing emoji", "Forward it"], "Silence helps bullies.", st='message'),
    Q("Is it 'snitching' to tell an adult?", "No. Getting help when someone's being hurt is the right move.", "Telling an adult is:", "Getting help", ["Snitching", "Pointless"], "Kindness takes guts.", st='safe'),
  ]),
], sources=gov('StopBullying.gov', 'https://www.stopbullying.gov', 'cyberbullying steps'))

K('safety.online-red-flags', 'Online Red Flags', 'When someone online crosses a line: stop and get help', 2, 'Alarm badge', 'Red Flag Radar', 'Never your fault. Always tell.',
  'Trusted adult: Tell a parent who you\'d go to if something online ever felt wrong.', [
  V('red-flags', 'Spot the Red Flags', '6-8', 'phone-screen.svg', [
    Q("Someone you met online asks you to keep your chats secret.", "Secrets, gifts, asking to move to a private app, or asking for photos are red flags. Stop and tell an adult.", "This is:", "A red flag: stop and tell an adult", ["Normal friendship", "A compliment"], "Safe people don't ask you to hide things.", st='warning'),
    Q("Someone threatens to share a photo unless you send more or pay.", "Don't send anything and don't pay. Stop replying, save the messages, and tell a trusted adult right away. It's never your fault.", "Do this:", "Stop, save messages, tell an adult now", ["Send what they ask", "Handle it alone"], "Adults and the NCMEC CyberTipline can help.", st='warning'),
  ]),
  V('get-help', 'Getting Help', '6-8', 'chat.svg', [
    Q("You're scared you'll get in trouble for telling.", "You won't be the one in trouble. The person pressuring you is doing something wrong.", "Telling an adult:", "Gets you help, not trouble", ["Gets you grounded forever", "Is useless"], "You are not to blame."),
    Q("Who can you tell?", "A parent, school counselor, teacher or another adult you trust.", "Tell:", "A parent, counselor or teacher", ["Nobody", "The person threatening you"], "Tell someone today."),
  ]),
], safety=["It's never your fault. Tell a trusted adult right away."], sources=gov('FBI - Sextortion warnings for teens', 'https://www.fbi.gov/how-we-can-help-you/scams-and-safety/common-scams-and-crimes/sextortion', 'warning signs, get adult help'))

K('safety.day-hike', 'Trail Ready', 'Pack the 10 essentials, dress smart, tell someone', 2, 'Hiking pack', 'Trail Boss', 'Tell someone. Pack the 10.',
  'Hike plan: With a parent, plan a short hike: route, return time and what to pack.', [
  V('essentials', 'The 10 Essentials', '3-5', 'checklist.svg', [
    Q("Which belongs in a day-hike pack?", "Water, snacks, map, light, first-aid kit, sun protection, extra layer, whistle.", "Pack:", "Water, map, light, first aid", ["Only your phone", "Nothing, it's short"], "Short hikes go wrong too."),
    Q("Before you go, tell someone...", "Your trail and when you'll be back.", "Tell someone:", "Your route and return time", ["Nothing", "Only after you're lost"], "Someone knows where to look."),
  ]),
  V('layers', 'Dress in Layers', '3-5', 'checklist.svg', [
    Q("Weather can change fast. Dress in...", "Layers you can add or take off, plus a rain jacket.", "Dress in:", "Layers", ["One heavy coat", "Shorts only, always"], "Layers adjust to the weather."),
    Q("Cotton in rain or cold?", "Cotton stays wet and cold. Quick-dry fabrics are better.", "Wet cotton:", "Keeps you cold", ["Dries instantly", "Is best for rain"], "Pack a dry layer."),
  ]),
  V('camp', 'Camp Food + Clean Water', '6-8', 'checklist.svg', [
    Q("Camping. Where does food go at night?", "In a locked container or bear box, away from tents. Never in your tent.", "Store food:", "Locked up, away from tents", ["Inside your tent", "On the picnic table"], "Animals smell everything."),
    Q("Stream water looks clean. Drink it?", "Treat it first with a filter, boiling, or purification tablets used as the package directs.", "Stream water:", "Treat it first", ["Drink it straight", "Clear means safe"], "Clear water can still carry germs."),
  ]),
], sources=gov('National Park Service - Hike Smart', 'https://www.nps.gov/articles/hikingsafety.htm', '10 essentials, trip plans'))

K('safety.trail-smart', 'Trail Skills', 'Compass, cold-weather trouble, ticks', 3, 'Compass', 'Navigator', 'Red in the shed.',
  'Compass try: Use a compass or compass app in your backyard to find north.', [
  V('compass', 'Find North With a Compass', '6-8', 'checklist.svg', [
    Q("The red needle on a compass points...", "North. 'Red in the shed' means turn the compass until the red needle sits in the north arrow.", "Red needle points:", "North", ["South", "Wherever you walk"], "On maps, north is usually up."),
    Q("Lost on a trail. Best first move?", "Stop. Stay put, stay calm, blow your whistle in threes.", "Lost? First:", "Stop and stay put", ["Run in any direction", "Hide"], "Staying put helps searchers."),
  ]),
  V('hypothermia', 'Too Cold: Early Signs', '6-8', 'checklist.svg', [
    Q("Friend is shivering hard, mumbling and fumbling with zippers.", "Those are early hypothermia signs. Get them dry, warm layers, out of the wind, and get help.", "These signs mean:", "Hypothermia: warm and dry them, get help", ["They're just tired", "Keep hiking faster"], "Wet plus wind gets dangerous."),
    Q("Best fix?", "Dry clothes, a hat, shelter from wind, warm drinks if alert.", "Help with:", "Dry layers and shelter", ["A cold swim", "Taking off layers"], "Call for help if it's bad."),
  ]),
  V('tick', 'Remove a Tick', '6-8', 'checklist.svg', [
    T("Tick on your skin.", "Fine-tipped tweezers close to the skin, pull straight up steadily, clean the spot.", "Order the removal", ["Grab with fine tweezers close to the skin", "Pull straight up, steady", "Clean the bite and your hands", "Tell an adult and watch for a rash"]),
    Q("Should you burn it or smother it with nail polish?", "No. Those old tricks don't work well. Use tweezers.", "Old tricks like burning:", "Don't use them", ["Work great", "Are required"], "Tweezers only."),
  ]),
], requires=['safety.day-hike'], sources=CDC("tick removal, hypothermia"))

K('safety.travel-smart', 'Travel Smart', 'Airports, hotels and travel backups', 3, 'Boarding pass', 'Jet Setter', 'ID, phone, backup cash.',
  'Trip prep: Before your next trip, find the fire exit map in your hotel room or plan your airport steps.', [
  V('airport', 'Airport Basics', '6-8', 'checklist.svg', [
    Q("Gate board shows your flight 'Gate change: B14.'", "Go to the new gate. Check the boards again near boarding time.", "Gate change:", "Go to the new gate", ["Stay at the old gate", "Leave the airport"], "Boards update often."),
    Q("Where do your boarding pass and ID go?", "One secure, easy pocket so you can show them fast and not lose them.", "Keep them:", "In one secure pocket", ["Loose in your bag", "Handed to strangers"], "Security asks for them often."),
  ]),
  V('hotel', 'Hotel Safety', '6-8', 'checklist.svg', [
    Q("Just checked into a hotel. First safety step?", "Find the fire exit map on the door and count doors to the nearest exit.", "First step:", "Find the fire exit map", ["Jump on the bed", "Open the door for anyone"], "Know two ways out."),
    Q("Someone knocks saying they're staff, and you didn't call.", "Don't open. Call the front desk to check.", "Do this:", "Call the front desk first", ["Open right away", "Shout your room number"], "Always use the door lock."),
  ]),
  V('backups', 'Travel Backups + Lost Passport', '9-12', 'checklist.svg', [
    Q("Smart travel backups?", "A charged power bank and some emergency cash kept separate from your wallet.", "Pack:", "Power bank and separate cash", ["All cash in one wallet", "Nothing"], "Lose one, still have the other."),
    Q("Passport lost on an international trip.", "Report it to local police and contact the nearest U.S. embassy or consulate.", "Lost passport abroad:", "Police report + U.S. embassy", ["Fly home without it", "Ignore it"], "Carry a photo of your passport page."),
  ]),
], requires=['safety.street-smart'], sources=gov('U.S. Department of State - Travel.State.Gov', 'https://travel.state.gov', 'lost passport abroad'))

K('safety.rideshare', 'Rideshare + Transit', 'Check the car, share the trip', 4, 'Transit card', 'City Rider', 'Match the plate before you get in.',
  'Practice run: Next time a family rideshare arrives, check the plate, car and driver name together.', [
  V('rideshare', 'Rideshare Safety', '9-12', 'phone-screen.svg', [
    T("Car pulls up.", "Match the plate, the car, and the driver's name and photo, ask 'Who are you here for?', share your trip.", "Order the check", ["Match the license plate", "Match car make and color", "Ask 'Who are you here for?'", "Share your trip with a parent"]),
    Q("Where do you sit?", "In the back seat, with your seatbelt on.", "Sit:", "Back seat, buckled", ["Front seat always", "No seatbelt"], "Exit on the curb side."),
  ]),
  V('transit', 'Public Transit', '9-12', 'checklist.svg', [
    Q("Reading a transit map. First find...", "Your stop and your direction of travel, shown by the last stop on the line.", "First find:", "Your stop and direction", ["The prettiest color", "Random stops"], "Check the line's end stop."),
    Q("Waiting at a stop at night?", "Stay in lit areas near other people, phone charged, aware of who's around.", "At night wait:", "In a lit area near people", ["In a dark corner", "With headphones at max"], "Trust your gut."),
  ]),
], requires=['safety.street-smart'])
print('safety written')
