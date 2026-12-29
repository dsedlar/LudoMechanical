/** Process and growth-mindset lines for each kind of day. Several borrow ideas the team is reading
    about in Legacy (sweep the sheds, keep a blue head, be a good ancestor), in our own words. */
export type PromptTheme = 'RED' | 'YELLOW' | 'GREEN' | 'GAME' | 'ANY'

export const PROMPTS: Record<PromptTheme, string[]> = {
  RED: [
    'Hard days are where you find out what you can become. Go find out.',
    'The rep you want to skip is the one that changes you.',
    'Pressure is a privilege. Train in it until it feels like home.',
    "Don't ask for it to be easier. Ask more of yourself.",
    'Tired is when your habits tell the truth. Make yours worth hearing.',
    'Compete on every possession, then help your teammate compete on the next one.',
    'Mistakes made at full speed are the price of getting better. Pay it.',
    'Keep a blue head in the hardest drill: breathe, see the floor, do your job.',
    'When you are at your best, that is the time to reach for more.',
    'Practice harder than the game so the game has nothing new to show you.',
    'You are not finished. Prove it on the next rep.',
    'Effort is the one skill nobody can guard.',
  ],
  YELLOW: [
    'Sharpen one thing today, on purpose, until it holds up.',
    'Details are the difference between knowing it and owning it.',
    'Slow is fine. Sloppy is not.',
    'Ask one good question today, then act on the answer.',
    'Better is a habit built in small, boring, honest reps.',
    'Sweep the sheds: no job is beneath someone who wants to be great.',
    'Coaching is a gift. Take it, use it, say thank you.',
    'Know why you are doing the drill, not just how.',
    'The next possession deserves your whole mind.',
    'Your standard is what you do when the whistle has not blown yet.',
    'Teach a teammate something today. You will learn it twice.',
    'Progress hides in the corners: footwork, talk, box out, sprint back.',
  ],
  GREEN: [
    'Recovery is part of the work. Do it like it matters.',
    'Look back honestly, keep what worked, change one thing.',
    'Growth needs rest. Sleep, fuel, stretch, and come back ready.',
    'Know yourself: what made you better this week, and what only made you busy?',
    'Check on a teammate today. A strong team is built between practices.',
    'Be a good ancestor: leave the jersey in a better place than you found it.',
    'Who you are off the floor shows up on it.',
    'Quiet days are for clear thinking. Picture yourself doing it right.',
    'Gratitude keeps you hungry and keeps you humble.',
    'Character is trained too. Do one thing nobody will see.',
  ],
  GAME: [
    'Trust the work. Play the possession in front of you.',
    'The scoreboard follows the process. Stay in the process.',
    'Keep a blue head when it gets loud.',
    'Win the next play. Then win the one after that.',
    'Play for the person next to you and the ones who come after you.',
    'You do not need to be perfect. You need to be present.',
    'Miss it, learn it, sprint back.',
    'Talk early, talk loud, and stay together.',
    'Bring the habits you built. That is enough.',
  ],
  ANY: [
    'Every day is a chance to add to the legacy. Add something.',
    'Champions do a little extra when no one is asking.',
    'You get better at what you repeat. Choose your repeats.',
    'Not there yet is a good place to be if you are still working.',
    'Own your role so well that the team cannot do without it.',
    'Leaders make more leaders. Pass something on today.',
    'Humility gets you in the gym. Ambition keeps you there.',
    'Measure yourself against who you were yesterday.',
  ],
}

/** The same line for everyone on a given day; each kind of day works through its own list. */
export function promptFor(date: string, theme: PromptTheme) {
  const list = PROMPTS[theme]
  return list[Math.floor(Date.parse(date + 'T12:00:00Z') / 86400000) % list.length]
}
