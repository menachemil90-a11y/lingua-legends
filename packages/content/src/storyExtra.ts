/**
 * Real Life scenarios and Detective cases, batch 5 (original, "ai-drafted" until a teacher reviews them).
 * Merged into REAL_LIFE_SCENARIOS / DETECTIVE_CASES in story.ts.
 */
import type { DetectiveCase, DialogueScenario } from './story';

export const EXTRA_SCENARIOS: DialogueScenario[] = [
  {
    id: 'rl-doctor',
    title: "At the doctor's",
    titleHe: 'אצל הרופאה',
    level: 'B1',
    reviewStatus: 'ai-drafted',
    setting: 'A family clinic, Wednesday morning',
    character: { name: 'Dr. Levi', role: 'Family doctor' },
    start: 'd1',
    nodes: [
      {
        id: 'd1',
        line: 'Hello, come in and sit down. What seems to be the problem?',
        choices: [
          { text: "I've had a sore throat and a high temperature since Monday.", next: 'd2', quality: 'best', feedback: { en: "Clear symptoms + Present Perfect with 'since' for something that started in the past and continues now.", he: 'תסמינים ברורים + Present Perfect עם since למשהו שהתחיל בעבר ונמשך עכשיו.' } },
          { text: 'My throat. It hurts.', next: 'd2', quality: 'ok', feedback: { en: 'Understandable, but give the doctor more detail: how long, and any other symptoms.', he: 'מובן, אבל כדאי לתת לרופאה יותר פרטים: כמה זמן ואילו תסמינים נוספים.' } },
          { text: 'I am sick since three days.', next: 'd2', quality: 'poor', feedback: { en: "Use the Present Perfect: 'I've been ill for three days.' ('for' + a period, 'since' + a starting point).", he: "משתמשים ב-Present Perfect: I've been ill for three days. (for + משך זמן, since + נקודת התחלה)." } },
        ],
      },
      {
        id: 'd2',
        line: 'I see. Have you taken any medicine for it?',
        choices: [
          { text: "Yes, I've taken paracetamol twice a day, but it hasn't helped much.", next: 'd3', quality: 'best', feedback: { en: 'Precise: what, how often, and the result.', he: 'מדויק: מה, באיזו תדירות ומה התוצאה.' } },
          { text: 'Some pills.', next: 'd3', quality: 'ok', feedback: { en: 'Name the medicine — doctors need to know exactly what you took.', he: 'ציינו את שם התרופה — הרופאה צריכה לדעת בדיוק מה לקחתם.' } },
          { text: 'Yes, I take one yesterday.', next: 'd3', quality: 'poor', feedback: { en: "'Yesterday' needs the Past Simple: 'I took one yesterday.'", he: "עם yesterday משתמשים בעבר פשוט: I took one yesterday." } },
        ],
      },
      {
        id: 'd3',
        line: "Let me have a look… It's a throat infection. I'll prescribe antibiotics: one tablet three times a day for seven days.",
        choices: [
          { text: 'Should I take them before or after meals?', next: 'd4', quality: 'best', feedback: { en: 'A useful, well-formed question about the instructions.', he: 'שאלה שימושית ומנוסחת היטב על ההוראות.' } },
          { text: 'OK.', next: 'd4', quality: 'ok', feedback: { en: "Fine, but it's worth checking the instructions you are not sure about.", he: 'בסדר, אבל כדאי לברר הוראות שאתם לא בטוחים בהן.' } },
          { text: 'I can stop when I feel better?', next: 'd3b', quality: 'poor', feedback: { en: "Question word order: 'Can I stop when I feel better?' — and the answer is important…", he: 'סדר מילים בשאלה: Can I stop when I feel better? — והתשובה חשובה…' } },
        ],
      },
      {
        id: 'd3b',
        line: "No — please finish the whole course, even if you feel better after a few days. Otherwise the infection can come back. Is that clear?",
        choices: [
          { text: "Yes, that's clear. I'll finish all of them.", next: 'd4', quality: 'best', feedback: { en: "You confirmed you understood — and 'I'll' shows a promise.", he: "אישרתם שהבנתם — ו-I'll מבטא הבטחה." } },
          { text: 'Fine.', next: 'd4', quality: 'ok', feedback: { en: 'Acceptable, though a full sentence sounds more reassuring.', he: 'מקובל, אם כי משפט מלא נשמע מרגיע יותר.' } },
        ],
      },
      {
        id: 'd4',
        line: 'After meals is best. Do you have any other questions?',
        choices: [
          { text: 'Could I have a note for school, please? I missed two days.', next: 'dend', quality: 'best', feedback: { en: "'Could I have…, please?' is a polite request, with a reason.", he: 'Could I have…, please? היא בקשה מנומסת, עם סיבה.' } },
          { text: "No, that's all. Thank you very much.", next: 'dend', quality: 'best', feedback: { en: 'A polite, natural way to finish.', he: 'דרך מנומסת וטבעית לסיים.' } },
          { text: 'No questions. Bye.', next: 'dend', quality: 'poor', feedback: { en: "Abrupt — add a 'thank you' at the end of a visit.", he: 'נשמע חד — הוסיפו תודה בסוף הביקור.' } },
        ],
      },
      { id: 'dend', line: 'Get well soon!', end: { en: 'You described your symptoms clearly and made sure you understood how to take your medicine.', he: 'תיארתם את התסמינים בבירור ווידאתם שהבנתם איך לקחת את התרופה.' } },
    ],
  },
  {
    id: 'rl-group-project',
    title: 'Group project: agreeing on a plan',
    titleHe: 'עבודה קבוצתית: מסכימים על תוכנית',
    level: 'B2',
    reviewStatus: 'ai-drafted',
    setting: 'The school library, a week before a presentation',
    character: { name: 'Noam', role: 'Classmate' },
    start: 'g1',
    nodes: [
      {
        id: 'g1',
        line: "So, the presentation is due next Thursday. Honestly, I think I should just do all the slides myself — it's faster.",
        choices: [
          { text: 'I appreciate the offer, but it might be fairer to split the work. How about you design the slides and I write the script?', next: 'g2', quality: 'best', feedback: { en: "Thank → disagree gently ('it might be…') → suggest an alternative ('How about…?').", he: 'מודים ← מסתייגים בעדינות (it might be…) ← מציעים חלופה (How about…?).' } },
          { text: 'No. We should share it.', next: 'g2', quality: 'ok', feedback: { en: "Clear, but blunt. Softeners like 'I think' or 'maybe' keep the conversation friendly.", he: 'ברור, אבל חד. מילים מרככות כמו I think או maybe שומרות על אווירה טובה.' } },
          { text: 'You always want to control everything.', next: 'g1b', quality: 'poor', feedback: { en: 'This attacks the person, not the plan. Criticise ideas, not people.', he: 'זה תוקף את האדם ולא את התוכנית. מבקרים רעיונות, לא אנשים.' } },
        ],
      },
      {
        id: 'g1b',
        line: 'Wow, okay… I was only trying to help. What do you suggest, then?',
        choices: [
          { text: 'Sorry, that came out wrong. I meant that sharing the work could be better for both of us.', next: 'g2', quality: 'best', feedback: { en: "'That came out wrong' is a natural way to repair a misunderstanding.", he: 'That came out wrong היא דרך טבעית לתקן אי-הבנה.' } },
          { text: "Let's just share it.", next: 'g2', quality: 'ok', feedback: { en: 'It moves on, but an apology would repair the mood.', he: 'זה מתקדם, אבל התנצלות הייתה משפרת את האווירה.' } },
        ],
      },
      {
        id: 'g2',
        line: "Fine. But I'm worried the script won't be ready in time. Can you finish it by Monday?",
        choices: [
          { text: "Yes — I'll have a first draft ready by Sunday evening, so you'll have time to comment on it.", next: 'g3', quality: 'best', feedback: { en: 'A concrete commitment with a deadline and a reason.', he: 'התחייבות מוחשית עם מועד וסיבה.' } },
          { text: 'Maybe.', next: 'g3', quality: 'ok', feedback: { en: "Vague promises worry teammates. Give a time: 'by Sunday'.", he: 'הבטחות מעורפלות מדאיגות את השותפים. תנו זמן: by Sunday.' } },
          { text: 'I will finishing it Monday.', next: 'g3', quality: 'poor', feedback: { en: "'Will' + base verb: 'I'll finish it by Monday.'", he: "will + פועל בסיס: I'll finish it by Monday." } },
        ],
      },
      {
        id: 'g3',
        line: "Great. One more thing — the teacher also wants a short video, and I really don't have time for that.",
        choices: [
          { text: "What if we ask Dana to make the video? She's good at editing, and we could help her with the script.", next: 'g4', quality: 'best', feedback: { en: "'What if we…?' proposes a solution that works for everyone.", he: 'What if we…? מציע פתרון שמתאים לכולם.' } },
          { text: "Then let's skip it.", next: 'g4', quality: 'ok', feedback: { en: 'Possible, but the teacher asked for it — a solution is better than skipping.', he: 'אפשרי, אבל המורה ביקשה את זה — עדיף למצוא פתרון מאשר לוותר.' } },
          { text: "That's not my problem.", next: 'g4', quality: 'poor', feedback: { en: "In a team, the task belongs to everyone. Offer an idea instead.", he: 'בצוות המשימה של כולם. הציעו רעיון במקום.' } },
        ],
      },
      {
        id: 'g4',
        line: "Good idea. So let's make sure we agree on who does what.",
        choices: [
          { text: "Sure: you design the slides, I write the script by Sunday, and we'll ask Dana about the video. Does that sound right?", next: 'gend', quality: 'best', feedback: { en: 'Summarising the agreement and checking it avoids confusion later.', he: 'סיכום ההסכמות ובדיקה שכולם מסכימים מונעים בלבול בהמשך.' } },
          { text: 'You know the plan.', next: 'gend', quality: 'ok', feedback: { en: 'Better to say the plan out loud so everyone has the same picture.', he: 'עדיף לומר את התוכנית בקול כדי שלכולם תהיה אותה תמונה.' } },
          { text: 'Whatever.', next: 'gend', quality: 'poor', feedback: { en: "'Whatever' sounds dismissive and can upset teammates.", he: 'Whatever נשמע מזלזל ועלול לפגוע בשותפים.' } },
        ],
      },
      { id: 'gend', line: "Perfect. I think this is going to be a really good presentation.", end: { en: 'You disagreed politely, offered solutions and summarised a fair plan.', he: 'הבעתם אי-הסכמה בנימוס, הצעתם פתרונות וסיכמתם תוכנית הוגנת.' } },
    ],
  },
];

export const EXTRA_CASES: DetectiveCase[] = [
  {
    id: 'case-edited-quote',
    title: 'The Edited Quote',
    titleHe: 'הציטוט הערוך',
    level: 'C2',
    briefing:
      'A scientist complains that the school magazine misquoted her about a water-saving project. Compare the documents and work out who changed the meaning of her words — and how they did it.',
    briefingHe: 'מדענית מתלוננת שמגזין בית הספר ציטט אותה באופן מטעה על פרויקט לחיסכון במים. השוו את המסמכים וגלו מי שינה את משמעות דבריה — ואיך.',
    suspects: [
      { id: 'noa', name: 'Noa', role: 'Student reporter' },
      { id: 'mr-rosen', name: 'Mr. Rosen', role: 'Magazine editor' },
      { id: 'tom', name: 'Tom', role: 'Layout designer' },
    ],
    evidence: [
      {
        id: 'ev-transcript',
        kind: 'document',
        title: 'Interview transcript (recorded 12 March)',
        from: 'Dr. Aviv',
        body: "The pilot was encouraging, but it is far too early to say it will solve the town's water shortage. If the results hold up next year, it could cut household use by up to a fifth.",
      },
      {
        id: 'ev-article',
        kind: 'document',
        title: 'Published article, page 3',
        body: 'SCIENTIST: NEW PROJECT "WILL SOLVE THE TOWN\'S WATER SHORTAGE" — Dr. Aviv says the project will cut household water use by a fifth.',
      },
      {
        id: 'ev-draft',
        kind: 'message',
        title: "Noa's draft, sent to the editor (14 March)",
        from: 'Noa → Mr. Rosen',
        body: 'Headline idea: "Promising water project — but too early to celebrate". I kept her exact words in the quote and checked them against the recording.',
      },
      {
        id: 'ev-email',
        kind: 'message',
        title: 'Email to the designer (15 March, 23:40)',
        from: 'Mr. Rosen → Tom',
        body: "Noa's headline is too weak — nobody will read it. Use her line about solving the water shortage instead; it's punchier. Print deadline is midnight.",
      },
      {
        id: 'ev-tom',
        kind: 'statement',
        title: "Tom's statement",
        from: 'Tom',
        body: 'I only place the text and photos. I copied the new headline exactly as it appeared in the email I received at 23:40.',
      },
    ],
    questions: [
      {
        id: 'eq1',
        prompt: 'According to the transcript, how certain was Dr. Aviv about the project?',
        options: ['Cautiously optimistic, but far from certain', 'Completely sure that it would succeed', 'Convinced that it had already failed'],
        answer: 0,
        explanation: {
          en: "'Encouraging, but far too early to say' signals cautious optimism; 'if' and 'could' are hedges that limit the claim.",
          he: "'Encouraging, but far too early to say' מבטא אופטימיות זהירה; if ו-could הן מילות הסתייגות שמגבילות את הטענה.",
        },
        evidenceIds: ['ev-transcript'],
      },
      {
        id: 'eq2',
        prompt: 'What makes the published headline misleading?',
        options: [
          'It turns a careful possibility into a definite promise by cutting part of her sentence.',
          "It spells the scientist's name incorrectly.",
          'It gives the wrong date for the interview.',
        ],
        answer: 0,
        explanation: {
          en: "She said it was 'far too early to say it will solve' the shortage. Quoting only 'will solve the town's water shortage' removes the hedge and reverses the meaning.",
          he: "היא אמרה שזה 'far too early to say it will solve' את המחסור. ציטוט של 'will solve the town's water shortage' בלבד מוחק את ההסתייגות והופך את המשמעות.",
        },
        evidenceIds: ['ev-transcript', 'ev-article'],
      },
      {
        id: 'eq3',
        prompt: 'Which document shows who decided to use the stronger headline?',
        options: ["Mr. Rosen's late-night email to Tom", "Noa's draft", 'The interview transcript'],
        answer: 0,
        explanation: {
          en: "The email instructs Tom to replace Noa's headline with the out-of-context line, just before the print deadline.",
          he: 'המייל מורה לתום להחליף את הכותרת של נועה בציטוט שהוצא מהקשרו, רגע לפני סגירת הגיליון.',
        },
        evidenceIds: ['ev-email', 'ev-draft', 'ev-tom'],
      },
    ],
    culpritId: 'mr-rosen',
    solution: {
      en: "Mr. Rosen took half of Dr. Aviv's sentence out of context to create a more dramatic headline. Noa quoted her accurately, and Tom only followed instructions. Quoting part of a sentence can reverse its meaning — keep the hedging words.",
      he: 'מר רוזן הוציא חצי משפט של ד"ר אביב מהקשרו כדי ליצור כותרת דרמטית יותר. נועה ציטטה אותה במדויק, ותום רק ביצע הוראות. ציטוט של חלק ממשפט יכול להפוך את משמעותו — שמרו על מילות ההסתייגות.',
    },
  },
];
