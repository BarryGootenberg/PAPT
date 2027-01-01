// EGP Coach: built-in practice material for AICE English General Paper (Cambridge 8021). All of it is original writing for
// Tutr in the STYLE of the exam, never copied from a past paper. Mark schemes stay on the relay until an answer is checked.
//
// Question kinds: short (a few words or a sentence), words (answer inside a word limit), own (explain in your own words),
// find (one exact word from the text), long (continuous prose, max 120 words).

export const SETS = [
  {
    id: 'b-library', section: 'B', title: 'The library that lends everything', about: 'An article about a town library that started lending tools instead of only books.',
    text: [
      'When the town of Harrow Creek announced that its library would close, few people were surprised. Borrowing had dwindled for a decade, the roof leaked, and the council had already sold the car park. What did surprise everyone was the response of the librarian, Dana Okoro. Rather than defending the shelves, she emptied a third of them.',
      'In place of the least-read books she installed drills, sewing machines, camping stoves and a telescope. Residents could borrow any of them for a week, free of charge, with an ordinary library card. Critics were scathing. One councillor called it "a garage sale with a stamp", and a retired teacher wrote to the local paper to complain that a place of learning had been turned into a shed.',
      'The figures, however, were difficult to dismiss. Within eighteen months membership had doubled. More unexpectedly, book loans rose by a fifth. Okoro believes the explanation is simple: people who came in for a ladder left with a novel. "Nobody feels judged when they ask for a drill," she says. "Some of our new members had not been inside a library since school, because they thought it was not for people like them."',
      'The scheme is not without problems. Tools come back broken, and repairs now consume a tenth of the budget. Two local hardware shops claim that their sales of basic equipment have suffered. Insurance was so costly that power saws had to be withdrawn altogether. Okoro is candid about all of this, but argues that the alternative was an empty building.',
      'There is also an environmental argument. A household drill is typically used for only a few minutes in its entire life, yet thousands are manufactured, packaged and shipped every day. Sharing one between two hundred families is not merely thrifty; it challenges the assumption that to use something we must first own it.',
      'Whether the idea would flourish elsewhere is uncertain. Harrow Creek is small, its residents know one another, and borrowers tend to return things because they will meet the librarian in the supermarket. In a large and anonymous city that informal pressure might disappear. Even so, eleven other towns have asked Okoro for advice, and the council that once planned to shut her library has quietly repaired the roof.',
    ],
    questions: [
      { n: 1, kind: 'short', marks: 2, q: 'Identify two signs in the first paragraph that the library was in decline.' },
      { n: 2, kind: 'find', marks: 1, q: 'Find one word in paragraph 2 that means "harshly critical".' },
      { n: 3, kind: 'find', marks: 1, q: 'Find one word in paragraph 4 that means "open and honest".' },
      { n: 4, kind: 'words', marks: 3, limit: 30, q: 'In about 30 words, explain why Okoro thinks lending tools made more people borrow books.' },
      { n: 5, kind: 'own', marks: 4, q: 'Explain in your own words what the author means by: (a) "difficult to dismiss" (paragraph 3) and (b) "informal pressure" (paragraph 6).' },
      { n: 6, kind: 'short', marks: 2, q: 'What does the councillor\'s phrase "a garage sale with a stamp" suggest about his attitude to the scheme?' },
      { n: 7, kind: 'long', marks: 8, limit: 120, q: 'In no more than 120 words, and using your own words as far as possible, explain the benefits and the drawbacks of the scheme.' },
      { n: 8, kind: 'short', marks: 2, q: 'What does the final detail about the roof suggest about the council?' },
      { n: 9, kind: 'words', marks: 2, limit: 20, q: 'In about 20 words, explain why the scheme might not work as well in a big city.' },
    ],
    scheme: [
      { n: 1, answer: 'Any two, 1 mark each: borrowing had fallen for ten years; the roof leaked; the council had sold the car park; closure was announced.' },
      { n: 2, answer: 'scathing' }, { n: 3, answer: 'candid' },
      { n: 4, answer: '1 mark each: people came in for a tool and noticed/took a book; asking for a tool does not make people feel judged; people who thought libraries were not for them came in.' },
      { n: 5, answer: '(a) 2 marks: hard to ignore / argue against / reject. (b) 2 marks: 1 for unofficial, not written in rules; 1 for the push to behave well because people know each other. No marks for reusing "difficult", "dismiss", "informal" or "pressure".' },
      { n: 6, answer: '1 mark: he looks down on it / thinks it is not serious or not a proper library. 1 mark for explaining how the words show it: a garage sale is cheap second-hand stuff, and the stamp means it only pretends to be official.' },
      { n: 7, answer: '1 mark per separate developed point, up to 8, and at least 2 from each side for more than 6. Benefits: membership doubled; book loans up by a fifth; reached people who avoided libraries; free use of costly items; less waste from making and shipping tools; saved the library. Drawbacks: broken tools and repairs take a tenth of the budget; local shops lost sales; insurance is expensive; power saws had to go; seen as losing its purpose as a place of learning; may depend on a small community.' },
      { n: 8, answer: '1 mark: the council has changed its mind and now supports the library. 1 mark: it did so "quietly", so it does not want to admit it was wrong.' },
      { n: 9, answer: '1 mark: people in a city do not know each other / are anonymous. 1 mark: so they feel less pushed to bring things back.' },
    ],
  },
  {
    id: 'a-trip', section: 'A', title: 'The science club trip', about: 'Three trips, one budget. Use the facts to decide and persuade.',
    text: [
      'The Westbrook High science club has 24 students and two teachers. They have raised $1,900 for one day trip in March. The bus seats 30 and must be back at school by 5:00 pm. Everyone must be able to take part: one student uses a wheelchair, and four students get seasick.',
      'OPTION 1: Coral Bay Marine Centre. Travel: 1 hour each way. Cost: $48 per person plus $350 for the bus. Students board a boat and take water samples with working scientists for three hours. The boat has a ramp. Trips are cancelled in high wind, which happens on about one day in five in March. Full refund if cancelled.',
      'OPTION 2: The Meridian Science Museum. Travel: 2 hours each way. Cost: $22 per person plus $700 for the bus. More than 200 hands-on exhibits and a planetarium show at 2:30 pm that lasts 45 minutes. Fully step-free. Most club members went there in sixth grade.',
      'OPTION 3: Pine Ridge Nature Reserve. Travel: 45 minutes each way. Cost: $15 per person plus $300 for the bus. A ranger leads a survey of birds and insects, and the results go into a national database. About half of the trail is sand and is not suitable for wheelchairs; the reserve will lend one all-terrain wheelchair if it is booked four weeks ahead. There is no shelter from rain.',
      'ADDITIONAL INFORMATION: (1) The club\'s motto is "Real science, done by us". (2) The principal likes trips that the local paper will write about. (3) Any money left over can buy microscopes, which cost $240 each. (4) One teacher is a keen bird-watcher. (5) Last year\'s trip was cancelled by bad weather and was never rescheduled. (6) The museum gift shop gives school groups 10% off.',
    ],
    questions: [
      { n: 1, kind: 'short', marks: 3, q: 'Work out the total cost of each option for all 26 people.' },
      { n: 2, kind: 'short', marks: 2, q: 'Which option gives the best value for the club\'s motto, "Real science, done by us"? Give one reason from the text.' },
      { n: 3, kind: 'short', marks: 4, q: 'Explain two disadvantages of Option 1 for this group. Use details from the text and explain why each one matters.' },
      { n: 4, kind: 'short', marks: 4, q: 'Explain two problems with Option 2, and one way the club could deal with one of them.' },
      { n: 5, kind: 'short', marks: 2, q: 'Identify the piece of additional information that is least useful for choosing a trip, and explain why.' },
      { n: 6, kind: 'long', marks: 10, limit: 120, q: 'Write to the rest of the club, in no more than 120 words, to persuade them which trip to choose. Justify your choice and explain why you rejected the other two.' },
    ],
    scheme: [
      { n: 1, answer: '1 mark each: Option 1 = 26 x 48 + 350 = $1,598. Option 2 = 26 x 22 + 700 = $1,272. Option 3 = 26 x 15 + 300 = $690.' },
      { n: 2, answer: 'Option 1 or Option 3 with 1 mark for the choice and 1 for the reason: students sample water with working scientists, or their survey results go into a national database. Option 2 earns at most 1 because visitors look at exhibits rather than do research.' },
      { n: 3, answer: '2 marks each (1 for the detail, 1 for why it matters to THIS group): four students get seasick, so they could not take part properly; one March day in five is too windy, and last year\'s trip was already lost to weather; it is the most expensive, leaving only about $300, enough for just one microscope.' },
      { n: 4, answer: 'Problem 1 and problem 2, 1-2 marks each to a total of 3: most members have been before, so they learn less that is new; 4 hours on the bus; the show ends at 3:15 pm, so with 2 hours of travel they would arrive back at about 5:15, after the limit. 1 mark for a sensible fix: leave before or skip the show, or ask for an earlier one.' },
      { n: 5, answer: '1 mark: (6) the gift shop discount, or (4) the teacher likes birds. 1 mark for why: it does not affect what students learn, the cost of the trip or who can take part.' },
      { n: 6, answer: 'Mark out of 10 for a clear choice, accurate evidence, linking evidence to this group\'s needs, rejecting BOTH other options with reasons, and persuasive, well-organised English. 9-10: all of these, with evidence weighed and nothing copied as a list. 6-8: clear and supported but one option is barely dealt with. 3-5: mostly lists facts. 1-2: a choice with little support. Any option can win if it is justified; choosing Option 3 should deal with the wheelchair booking and the rain.' },
    ],
  },
];

// Original prompts in the exam's three areas. cmd = the command words to notice. area: 1 society/economy/history/politics,
// 2 science/technology/environment, 3 literature/language/arts/media.
export const PROMPTS = [
  { id: 'p1', area: 1, q: 'To what extent does your country provide good enough public services?' },
  { id: 'p2', area: 1, q: 'Evaluate the view that very high salaries and bonuses can never be justified.' },
  { id: 'p3', area: 1, q: 'To what extent does your country protect human rights?' },
  { id: 'p4', area: 1, q: '"History is mostly useful for avoiding old mistakes." Discuss.' },
  { id: 'p5', area: 1, q: 'Assess how far young people in your country have a real voice in decisions that affect them.' },
  { id: 'p6', area: 1, q: 'To what extent is tourism good for the places people visit?' },
  { id: 'p7', area: 1, q: 'Should voting be a legal duty? Discuss with reference to your country.' },
  { id: 'p8', area: 1, q: 'Evaluate the claim that working from home improves people\'s lives.' },
  { id: 'p9', area: 2, q: 'To what extent can technology solve environmental problems?' },
  { id: 'p10', area: 2, q: '"Space exploration is a waste of money." Evaluate this view.' },
  { id: 'p11', area: 2, q: 'Assess the effect of artificial intelligence on education in your country.' },
  { id: 'p12', area: 2, q: 'How far should governments use cameras and data to keep people safe?' },
  { id: 'p13', area: 2, q: 'To what extent is your country prepared for natural disasters?' },
  { id: 'p14', area: 2, q: 'Discuss whether individuals or governments should do more to reduce waste.' },
  { id: 'p15', area: 2, q: 'Evaluate the benefits and the risks of self-driving vehicles.' },
  { id: 'p16', area: 3, q: '"Sport matters more than the arts in modern life." Discuss.' },
  { id: 'p17', area: 3, q: 'To what extent does social media help people to be better informed?' },
  { id: 'p18', area: 3, q: 'Evaluate the view that famous people have a duty to be good role models.' },
  { id: 'p19', area: 3, q: 'Assess how important it is to keep traditional crafts alive.' },
  { id: 'p20', area: 3, q: 'Discuss the effect of advertising on young people.' },
  { id: 'p21', area: 3, q: 'To what extent are books still important in a world of screens?' },
];
