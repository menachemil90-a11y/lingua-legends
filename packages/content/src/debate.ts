/** Debate Arena practice topics (original). Positions are never scored — only how they are argued. */
import type { CefrLevel } from '@lingua/shared';

export interface DebateTopic {
  id: string;
  level: CefrLevel;
  motion: string;
  motionHe: string;
  /** The opposing argument shown after the player's opening, for each side the player picks. */
  opposition: { for: string; against: string };
  phrases: string[];
  openingWords: [number, number];
  rebuttalWords: [number, number];
  /** The opponent's prepared closing remarks (shown before the player's closing). */
  closingOpp: { for: string; against: string };
  closingWords: [number, number];
  /**
   * One possible strong opening for each side, shown after the player finishes so they can compare
   * structure (position, reason, example, concession, conclusion). Never used to grade the player.
   */
  modelOpening: { for: string; against: string };
  /** Topic vocabulary with Hebrew glosses. */
  vocabulary: { en: string; he: string }[];
  reviewStatus: 'ai-drafted' | 'reviewed';
}

export const DEBATE_TOPICS: DebateTopic[] = [
  {
    id: 'debate-uniforms',
    level: 'B1',
    motion: 'School uniforms should be compulsory.',
    motionHe: 'תלבושת אחידה צריכה להיות חובה בבתי ספר.',
    opposition: {
      for: 'Uniforms take away a simple way for teenagers to express who they are. Families also pay extra for clothes that students only wear at school.',
      against: 'Without uniforms, students compete over brands and expensive clothes. Uniforms make everyone equal and save time every morning.',
    },
    phrases: ['In my opinion, …', 'The main reason is that …', 'For example, …', 'Some people argue that …, however …', 'To sum up, …'],
    openingWords: [60, 140],
    rebuttalWords: [40, 110],
    closingOpp: {
      for: 'In the end, school is about learning, not about fashion rules. Students can be equal and respectful without everyone wearing the same clothes.',
      against: 'Freedom to choose clothes matters less than a calm, focused school where nobody is judged by what they can afford.',
    },
    closingWords: [30, 80],
    modelOpening: {
      for: 'In my opinion, school uniforms should be compulsory because they make school a fairer place. When everyone wears the same clothes, nobody is judged for what they can afford. For example, a student from a family with less money does not have to worry about brands or fashion. Uniforms also save time in the morning, since students do not need to choose what to wear. Some people argue that uniforms limit self-expression; however, students can still show their personality through their ideas, hobbies and friendships. For these reasons, I believe uniforms help everyone focus on learning.',
      against: 'In my opinion, school uniforms should not be compulsory because clothes are an important way for teenagers to express who they are. Choosing what to wear helps young people build confidence and make their own decisions. For example, a student who loves art might show it through colourful clothes. Uniforms can also be expensive, since families must buy special items that are only worn at school. Some people argue that uniforms stop competition over brands; however, schools can solve this with simple rules about clothes. For these reasons, I believe students should be free to choose.',
    },
    vocabulary: [
      { en: 'compulsory', he: 'חובה' },
      { en: 'express yourself', he: 'להביע את עצמך' },
      { en: 'peer pressure', he: 'לחץ חברתי' },
      { en: 'afford', he: 'להרשות לעצמך (כלכלית)' },
      { en: 'equality', he: 'שוויון' },
    ],
    reviewStatus: 'ai-drafted',
  },
  {
    id: 'debate-online-learning',
    level: 'B2',
    motion: 'Online learning is as effective as learning in a classroom.',
    motionHe: 'למידה מקוונת יעילה כמו למידה בכיתה.',
    opposition: {
      for: 'Many students lose concentration at home, and they miss the immediate feedback and social contact that a classroom provides.',
      against: 'Online courses let students learn at their own pace, replay difficult explanations and reach excellent teachers anywhere in the world.',
    },
    phrases: ['I would argue that …', 'This is mainly because …', 'Research suggests that …', 'While it is true that …, …', 'As a result, …'],
    openingWords: [80, 160],
    rebuttalWords: [60, 130],
    closingOpp: {
      for: 'A screen can deliver information, but a classroom builds habits, friendships and the discipline to learn together.',
      against: 'What matters is what students learn, not where they sit. With good design, online courses reach people a classroom never could.',
    },
    closingWords: [40, 90],
    modelOpening: {
      for: 'I believe online learning can be just as effective as learning in a classroom, because what matters most is how a course is designed, not where it takes place. Well-planned online lessons let students learn at their own pace and repeat difficult parts as many times as they need. For example, a student who struggles with a maths topic can pause a video, try practice questions and get instant feedback. Online courses also give access to excellent teachers who may live in another city or country. Admittedly, some learners miss the energy of a real classroom. However, live video sessions and group projects can recreate much of that contact. Therefore, online learning deserves the same respect as traditional teaching.',
      against: 'In my opinion, online learning is not as effective as learning in a classroom, because real understanding often grows from direct human contact. In a classroom, a teacher can notice immediately when a student looks confused and explain the idea in a different way. For example, a quick question during a lesson can clear up a problem that might take days to solve by email. Classrooms also help students stay focused, since there are fewer distractions than at home. It is true that online courses are flexible and convenient. Nevertheless, flexibility does not replace the motivation that comes from learning together. For these reasons, I believe classrooms remain the more effective choice for most students.',
    },
    vocabulary: [
      { en: 'effective', he: 'יעיל' },
      { en: 'at your own pace', he: 'בקצב שלך' },
      { en: 'immediate feedback', he: 'משוב מיידי' },
      { en: 'concentration', he: 'ריכוז' },
      { en: 'access', he: 'נגישות, גישה' },
    ],
    reviewStatus: 'ai-drafted',
  },
  {
    id: 'debate-car-free',
    level: 'B2',
    motion: 'City centres should be closed to private cars.',
    motionHe: 'יש לסגור את מרכזי הערים לרכבים פרטיים.',
    opposition: {
      for: 'Closing city centres hurts elderly and disabled people, delivery workers and small shops that depend on customers who drive.',
      against: 'Cars make city centres noisy, polluted and dangerous. Without them, streets could be used for people, trees and public transport.',
    },
    phrases: ['From my point of view, …', 'One major advantage is …', 'Consequently, …', 'Admittedly, …; nevertheless, …', 'In conclusion, …'],
    openingWords: [80, 160],
    rebuttalWords: [60, 130],
    closingOpp: {
      for: 'A city must work for everyone who lives and works in it. Banning cars solves one problem by creating several new ones.',
      against: 'Cities that removed cars became quieter, cleaner and busier with people. The question is not whether to change, but how quickly.',
    },
    closingWords: [40, 90],
    modelOpening: {
      for: 'I strongly believe that city centres should be closed to private cars, because they would become cleaner, safer and more pleasant places to live. Fewer cars mean less air pollution, which leads to better health for everyone, especially children and older people. For example, several European cities that created car-free zones reported quieter streets and more people walking and cycling. Shops and cafes also tend to benefit when streets are full of pedestrians instead of traffic. Some people argue that closing the centre would make life difficult for workers and shoppers. However, good public transport and park-and-ride services can solve most of these problems. Therefore, a car-free centre is a smart investment in the future.',
      against: 'In my opinion, city centres should not be completely closed to private cars, because many people depend on them for work and daily life. Not everyone can walk or cycle long distances, and public transport is often slow or unreliable. For example, an elderly person or a parent with small children may find it very hard to reach the centre without a car. Businesses could also lose customers who prefer to drive and park nearby. It is true that traffic causes pollution and noise. However, cities can reduce these problems with electric buses, low-emission zones and better parking rules, without banning cars altogether. For these reasons, I believe a complete ban would go too far.',
    },
    vocabulary: [
      { en: 'pedestrian', he: 'הולך רגל' },
      { en: 'pollution', he: 'זיהום' },
      { en: 'accessible', he: 'נגיש' },
      { en: 'public transport', he: 'תחבורה ציבורית' },
      { en: 'congestion', he: 'עומס תנועה' },
    ],
    reviewStatus: 'ai-drafted',
  },
  {
    id: 'debate-ai-homework',
    level: 'C1',
    motion: 'Students should be allowed to use AI tools for homework.',
    motionHe: 'יש להתיר לתלמידים להשתמש בכלי בינה מלאכותית בשיעורי בית.',
    opposition: {
      for: 'If AI writes the answer, students skip the thinking that homework is meant to train, and teachers can no longer see what a student actually understands.',
      against: 'AI tools will be part of every workplace. Banning them at school only teaches students to hide their use instead of learning to use them responsibly.',
    },
    phrases: ['It could be argued that …', 'A more convincing view is that …', 'This overlooks the fact that …', 'Critics claim …; yet …', 'On balance, …'],
    openingWords: [100, 200],
    rebuttalWords: [80, 160],
    closingOpp: {
      for: 'Homework exists to build thinking, and thinking cannot be outsourced. Allowing AI tools turns practice into copying.',
      against: 'The real skill of the future is judging and improving what AI produces. Schools should teach that skill openly, not pretend the tools do not exist.',
    },
    closingWords: [50, 110],
    modelOpening: {
      for: 'I would argue that students should be allowed to use AI tools for homework, because these tools are already part of the world they will work in, and schools should teach them to use technology responsibly. Banning AI does not make it disappear; it simply pushes its use into secrecy, where nobody learns good habits. When used well, AI can act as a patient tutor that explains a difficult concept in several ways. For example, a student who is stuck on a chemistry problem can ask for a hint rather than the full answer, and then check their own reasoning. Admittedly, some students may be tempted to copy answers without thinking. However, teachers can design tasks that require personal reflection, drafts and explanations, which makes copying far less useful. Therefore, guided and transparent use of AI is a more realistic and educational approach than a ban.',
      against: 'From my point of view, students should not be allowed to use AI tools for homework, because the main purpose of homework is to practise thinking independently. When an AI tool writes an essay or solves a problem, the student may produce a correct answer without developing the skills the task was designed to build. For example, a learner who asks an AI to summarise a novel may never practise reading closely or forming an opinion of their own. It also becomes much harder for teachers to know what a student really understands, which makes their feedback less accurate. Admittedly, AI can sometimes explain ideas clearly. Nevertheless, that kind of support is better offered in class, where a teacher can guide its use. For these reasons, I believe homework should remain a space for independent effort.',
    },
    vocabulary: [
      { en: 'outsource', he: 'להעביר לגורם חיצוני' },
      { en: 'responsibly', he: 'באחריות' },
      { en: 'transparency', he: 'שקיפות' },
      { en: 'critical thinking', he: 'חשיבה ביקורתית' },
      { en: 'plagiarism', he: 'גניבה ספרותית' },
    ],
    reviewStatus: 'ai-drafted',
  },
  {
    id: 'debate-weekend-homework',
    level: 'B1',
    motion: 'Teachers should not give homework at the weekend.',
    motionHe: 'מורים לא צריכים לתת שיעורי בית בסוף השבוע.',
    opposition: {
      for: 'A little weekend homework helps students remember what they learned during the week. Without it, many forget everything by Sunday.',
      against: 'Teenagers need real rest, time with family and time for hobbies. Weekend homework makes students tired and stressed before the week even starts.',
    },
    phrases: ['I strongly believe that …', 'Firstly, …', 'In addition, …', 'Some people say that …, but …', 'To sum up, …'],
    openingWords: [60, 130],
    rebuttalWords: [40, 100],
    closingOpp: {
      for: 'Short, useful tasks at the weekend keep learning alive. The answer is better homework, not no homework.',
      against: 'Rested students learn better on Sunday morning. Free weekends are an investment in learning, not a break from it.',
    },
    closingWords: [30, 80],
    modelOpening: {
      for: 'In my opinion, teachers should not give homework at the weekend because students need time to rest. After five busy days at school, young people need time to sleep, play sports and see their families. For example, a student who spends Saturday doing exercises may feel tired and stressed on Monday morning. Free weekends also give students time for hobbies, which are important for their development. Some people say that weekend homework helps students remember what they learned; however, a short review on Monday can do the same job. For these reasons, I believe weekends should be free of homework.',
      against: 'In my opinion, teachers should be allowed to give some homework at the weekend because regular practice helps students remember what they learn. If students stop studying for two days, they often forget important ideas. For example, a short reading task or ten vocabulary words on Saturday can keep English fresh in their minds. Weekend homework can also be more relaxed and creative, such as watching a film in English. It is true that students need to rest. However, a small task of thirty minutes still leaves plenty of free time. For these reasons, I believe light weekend homework is useful.',
    },
    vocabulary: [
      { en: 'rest', he: 'מנוחה' },
      { en: 'stressed', he: 'לחוץ' },
      { en: 'remember', he: 'לזכור' },
      { en: 'hobby', he: 'תחביב' },
      { en: 'balance', he: 'איזון' },
    ],
    reviewStatus: 'ai-drafted',
  },
  {
    id: 'debate-phones-school',
    level: 'B1',
    motion: 'Mobile phones should be banned during the whole school day.',
    motionHe: 'יש לאסור טלפונים ניידים במשך כל יום הלימודים.',
    opposition: {
      for: 'Phones are useful tools: students can check information, use dictionaries and contact their parents in an emergency.',
      against: 'Phones distract students in lessons and during breaks. Without them, students talk to each other and play together again.',
    },
    phrases: ['In my view, …', 'The most important reason is …', 'For instance, …', 'It is true that …; however, …', 'In conclusion, …'],
    openingWords: [60, 130],
    rebuttalWords: [40, 100],
    closingOpp: {
      for: 'Teaching students to use phones wisely is better than pretending phones do not exist.',
      against: 'A few hours without screens every day is a gift: more attention in class and more real conversations at break.',
    },
    closingWords: [30, 80],
    modelOpening: {
      for: 'In my opinion, mobile phones should be banned during the whole school day because they distract students from learning. Even when a phone is silent, many students check it again and again. For example, a notification during a lesson can break concentration for several minutes. Without phones, students also talk more to each other during breaks, which helps them build real friendships. Some people argue that phones are useful in an emergency; however, parents can always call the school office. For these reasons, I believe a full ban helps students focus and connect.',
      against: 'In my opinion, mobile phones should not be banned during the whole school day because they can be useful tools for learning. Students can use them to look up words, check information or take photos of notes on the board. For example, in an English lesson a student can quickly find the meaning of a new word in a dictionary app. Phones also help students contact their parents if plans change. It is true that phones can be distracting. However, clear rules, such as keeping phones in bags during lessons, can solve this problem. For these reasons, I believe a full ban is not necessary.',
    },
    vocabulary: [
      { en: 'distract', he: 'להסיח את הדעת' },
      { en: 'emergency', he: 'מקרה חירום' },
      { en: 'ban', he: 'לאסור; איסור' },
      { en: 'break (between lessons)', he: 'הפסקה' },
      { en: 'screen time', he: 'זמן מסך' },
    ],
    reviewStatus: 'ai-drafted',
  },
  {
    id: 'debate-four-day-week',
    level: 'B2',
    motion: 'Schools should move to a four-day week with longer days.',
    motionHe: 'בתי הספר צריכים לעבור לשבוע של ארבעה ימים עם ימים ארוכים יותר.',
    opposition: {
      for: 'Longer school days exhaust younger students, and working parents would struggle to find childcare on the fifth day.',
      against: 'A four-day week gives students a full day for rest, projects or family, and schools save on transport and energy.',
    },
    phrases: ['I would argue that …', 'A key advantage is …', 'This would lead to …', 'Admittedly, …; even so, …', 'On balance, …'],
    openingWords: [80, 150],
    rebuttalWords: [60, 120],
    closingOpp: {
      for: 'The school week should fit children, not budgets. Five shorter days protect attention and family routines.',
      against: 'Countries that tried shorter weeks saw happier students and stable results. It is a reform worth testing.',
    },
    closingWords: [40, 90],
    modelOpening: {
      for: 'I believe schools should move to a four-day week with longer days, because this would give students more time to rest, explore their interests and focus deeply when they are at school. Longer school days allow for extended lessons, which leads to deeper projects instead of rushed forty-minute periods. For example, a science class could run a full experiment from start to finish in one session. A free fifth day could also be used for sports, volunteering or catching up on difficult subjects. Some people argue that longer days would make students too tired. However, schools can add more breaks and active lessons to keep energy levels high. Therefore, a four-day week could improve both learning and well-being.',
      against: 'In my opinion, schools should not move to a four-day week with longer days, because most students cannot concentrate well for so many hours in a row. Learning tends to suffer in the late afternoon, when attention drops and lessons become less effective. For example, a student who starts at eight and finishes at five may remember very little from the last lessons of the day. A free weekday can also create problems for working parents, who would need to find childcare. It is true that a shorter week sounds attractive. However, the benefits would probably be lost if students are exhausted on school days. For these reasons, I believe the traditional five-day week works better.',
    },
    vocabulary: [
      { en: 'exhausted', he: 'מותש' },
      { en: 'childcare', he: 'השגחה על ילדים' },
      { en: 'reform', he: 'רפורמה' },
      { en: 'routine', he: 'שגרה' },
      { en: 'trial period', he: 'תקופת ניסיון' },
    ],
    reviewStatus: 'ai-drafted',
  },
  {
    id: 'debate-zoos',
    level: 'B2',
    motion: 'Zoos do more harm than good.',
    motionHe: 'גני חיות גורמים יותר נזק מתועלת.',
    opposition: {
      for: 'Modern zoos protect endangered species, run breeding programmes and teach millions of children to care about wildlife.',
      against: 'Even the best enclosure is a tiny copy of the wild. Many animals show signs of stress, and money could protect natural habitats instead.',
    },
    phrases: ['From my perspective, …', 'There is strong evidence that …', 'Take, for example, …', 'Critics may say …; nevertheless, …', 'All things considered, …'],
    openingWords: [80, 150],
    rebuttalWords: [60, 120],
    closingOpp: {
      for: 'Without zoos, some species would already be extinct. Improving zoos is wiser than closing them.',
      against: 'Protecting wild places protects whole ecosystems, not just the few animals people pay to see.',
    },
    closingWords: [40, 90],
    modelOpening: {
      for: 'In my opinion, zoos do more harm than good, because keeping wild animals in small, artificial spaces often damages their physical and mental health. Many animals in zoos show signs of stress, such as walking in circles or repeating the same movements. For example, large animals like elephants and polar bears are used to travelling long distances in the wild, which is impossible in an enclosure. Moreover, most zoo animals belong to species that are not endangered, so their captivity does little for conservation. Some people argue that zoos educate the public. However, documentaries and wildlife reserves can teach people about animals without keeping them captive. Therefore, I believe the harm outweighs the benefits.',
      against: 'In my opinion, zoos do more good than harm, because modern zoos play an important role in protecting endangered species. Many zoos run breeding programmes that help rare animals survive and, in some cases, return to the wild. For example, several species that had almost disappeared in nature were saved thanks to careful breeding in zoos. Zoos also inspire children to care about nature, since seeing a real animal is often more powerful than watching a screen. It is true that some old zoos kept animals in poor conditions. However, good zoos today provide large, natural spaces and follow strict welfare rules. For these reasons, I believe well-run zoos are worth keeping.',
    },
    vocabulary: [
      { en: 'endangered species', he: 'מין בסכנת הכחדה' },
      { en: 'habitat', he: 'בית גידול' },
      { en: 'enclosure', he: 'מתחם, מכלאה' },
      { en: 'conservation', he: 'שימור' },
      { en: 'captivity', he: 'שבי' },
    ],
    reviewStatus: 'ai-drafted',
  },
  {
    id: 'debate-space',
    level: 'C1',
    motion: 'Space exploration is worth its enormous cost.',
    motionHe: 'חקר החלל שווה את העלות העצומה שלו.',
    opposition: {
      for: 'Billions spent on rockets could fund hospitals, schools and climate solutions on Earth today, where the need is urgent and certain.',
      against: 'Space research has given us satellites, weather forecasts and medical technologies, and it inspires young people to study science.',
    },
    phrases: ['It is widely held that …', 'A compelling argument is that …', 'This is illustrated by …', 'While opponents contend that …, …', 'Ultimately, …'],
    openingWords: [100, 180],
    rebuttalWords: [80, 150],
    closingOpp: {
      for: 'Curiosity is valuable, but priorities matter. Until basic needs are met on Earth, space can wait.',
      against: 'Investing in the unknown has always paid back in unexpected ways. Cutting it would make our future poorer, not richer.',
    },
    closingWords: [50, 110],
    modelOpening: {
      for: 'I am convinced that space exploration is worth its enormous cost, because the knowledge and technology it produces benefit life on Earth in ways that are easy to underestimate. Many everyday inventions, from improved water filters to medical imaging techniques, were developed or refined for space missions. For example, satellites that were originally designed for research now help farmers plan their harvests and warn communities about approaching storms. Space programmes also inspire young people to study science and engineering, which strengthens entire economies. Admittedly, the money could be spent on urgent problems such as poverty or health care. However, space budgets are a small share of national spending, and the long-term returns are considerable. Therefore, I believe space exploration is a wise investment rather than a luxury.',
      against: 'I would argue that space exploration is not worth its enormous cost while so many urgent problems remain unsolved on Earth. Every year, billions are spent on rockets and missions that may take decades to produce practical results. For example, the cost of a single large mission could fund clean water projects or vaccination programmes for millions of people. Moreover, many useful technologies could be developed directly, through targeted research, without sending anything into space. Admittedly, space science has produced valuable discoveries. Nevertheless, governments have a responsibility to prioritise needs that affect people today, such as climate change, health and education, because these problems cannot wait. For these reasons, I believe space exploration should receive far less public money until these challenges are addressed.',
    },
    vocabulary: [
      { en: 'spin-off technology', he: 'טכנולוגיה נלווית שנולדה ממחקר' },
      { en: 'allocate (funds)', he: 'להקצות (כספים)' },
      { en: 'priority', he: 'עדיפות' },
      { en: 'long-term', he: 'ארוך טווח' },
      { en: 'inspire', he: 'לעורר השראה' },
    ],
    reviewStatus: 'ai-drafted',
  },
  {
    id: 'debate-voting-age',
    level: 'C2',
    motion: 'The voting age should be lowered to sixteen.',
    motionHe: 'יש להוריד את גיל ההצבעה לשש-עשרה.',
    opposition: {
      for: 'Most sixteen-year-olds have little experience of taxes, work or independent life, and they may be more easily swayed by their surroundings.',
      against: 'Sixteen-year-olds can work, pay taxes and will live longest with today\'s decisions; denying them a vote is hard to justify.',
    },
    phrases: ['It is my contention that …', 'The crux of the matter is …', 'A case in point is …', 'Granted, …; yet this hardly justifies …', 'In the final analysis, …'],
    openingWords: [120, 200],
    rebuttalWords: [90, 160],
    closingOpp: {
      for: 'Voting is a serious responsibility. Civic education first, and the vote at eighteen, protects both young people and democracy.',
      against: 'Democracy grows stronger when more of those affected have a voice. Early voting builds lifelong participation.',
    },
    closingWords: [60, 120],
    modelOpening: {
      for: 'I would argue that the voting age should be lowered to sixteen, because young people are directly affected by political decisions and are perfectly capable of forming considered opinions about them. Sixteen-year-olds may work, pay taxes in some cases, and will live with the consequences of policies on education, housing and climate change for longer than any other group. For example, in countries that have already lowered the voting age, research suggests that young voters are just as likely to vote thoughtfully as older ones, and that early voting tends to become a lifelong habit. Admittedly, critics argue that teenagers lack experience and may be easily influenced. However, the same could be said of many adult voters, and nobody proposes testing adults before they vote. Therefore, extending the vote to sixteen-year-olds would strengthen democracy rather than weaken it.',
      against: 'From my point of view, the voting age should not be lowered to sixteen, because voting is a serious responsibility that requires a level of independence and experience most sixteen-year-olds have not yet reached. At that age, many young people still depend heavily on their parents, schools and social media for their views, which makes truly independent judgement more difficult. For example, a teenager who has never paid rent, managed a household budget or held a full-time job may find it hard to weigh complex economic proposals. Admittedly, young people are affected by political decisions and deserve a voice. Nevertheless, there are better ways to give them that voice, such as youth councils, consultations and stronger civic education in schools. For these reasons, I believe eighteen remains a sensible age for full voting rights.',
    },
    vocabulary: [
      { en: 'enfranchise', he: 'להעניק זכות בחירה' },
      { en: 'civic education', he: 'חינוך אזרחי' },
      { en: 'swayed', he: 'מושפע, מוסט' },
      { en: 'participation', he: 'השתתפות' },
      { en: 'justify', he: 'להצדיק' },
    ],
    reviewStatus: 'ai-drafted',
  },
];
