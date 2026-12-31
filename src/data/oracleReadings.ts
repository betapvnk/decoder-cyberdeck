import { DEEP_READINGS } from '../lib/oracleDeep.ts'
/** Hand-written Oracle readings. Each evocative line is paired with its own answer. */
import type { Kind, Tone, Topic } from '../lib/oracleAnswer.ts'

export type ReadingPair = readonly [line: string, answer: string]

export type TopicReadings = {
  yes: readonly ReadingPair[]
  mixed: readonly ReadingPair[]
  no: readonly ReadingPair[]
  shouldYes?: readonly ReadingPair[]
  shouldMixed?: readonly ReadingPair[]
  shouldNo?: readonly ReadingPair[]
  when: readonly ReadingPair[]
  who: readonly ReadingPair[]
  action: readonly ReadingPair[]
  where: readonly ReadingPair[]
  why: readonly ReadingPair[]
  statement: readonly ReadingPair[]
}

const BIG_POOL: readonly ReadingPair[] = DEEP_READINGS.soul!.readings
const BIG_READINGS: TopicReadings = {
  yes: BIG_POOL, mixed: BIG_POOL, no: BIG_POOL, when: BIG_POOL, who: BIG_POOL,
  action: BIG_POOL, where: BIG_POOL, why: BIG_POOL, statement: BIG_POOL,
}

export const ORACLE_READINGS: Record<Topic, TopicReadings> = {
  love: {
    yes: [
      ['A little warmth is growing between the everyday messages.', 'So the answer is yes, if you are honest about how you feel.'],
      ['Love often starts with an ordinary conversation that neither person wants to end.', 'So the answer is yes. Stay open to connecting, and see how the other person responds.'],
    ],
    mixed: [
      ['Some feelings take longer to say out loud than they do to grow.', 'So the answer is not yet. Give things a little time and pay attention to what they do, not just what they say.'],
    ],
    no: [
      ['The right kind of love lets both people relax.', 'So the answer is probably no. You deserve a connection where both people make an effort.'],
    ],
    shouldYes: [
      ['A short, sincere message can brighten someone else’s evening.', 'So the answer is yes, reach out with something simple and friendly, and give them room to reply.'],
    ],
    shouldMixed: [
      ['Even the brightest neon looks softer after a good night’s rest.', 'So the answer is not yet. Wait until you feel calm, then say what you mean clearly.'],
    ],
    shouldNo: [
      ['Love feels easier when neither person has to keep guessing.', 'So the answer is no, not today. Take some time for yourself, and notice whether your feelings are being returned.'],
    ],
    when: [
      ['Streetlights are coming on, and people are heading out to meet one another.', 'So the answer is within the next few weeks, especially if you make time to get out and meet people.'],
      ['The best connections often grow slowly, like a song you learn to love.', 'So the answer is gradually, over the next few months. Keep spending time with people you enjoy.'],
    ],
    who: [
      ['Love shows up in small, steady acts of attention.', 'So the answer is someone kind who listens to you and makes an effort to see you again.'],
      ['Two people can share the same playlist and still hear different songs.', 'So the answer is someone who is honest with you and lets you be completely yourself.'],
    ],
    action: [
      ['An honest conversation is worth more than a dozen unsent drafts.', 'So the answer is: tell the person simply how you feel, then listen to what they have to say.'],
      ['Your heart needs some ordinary, happy days too.', 'So the answer is: plan something you enjoy this week, and invite someone you feel comfortable with.'],
    ],
    where: [
      ['The city is full of small places where strangers start talking.', 'So the answer is somewhere you already enjoy spending time, like a class, a concert, or a friend’s gathering.'],
    ],
    why: [
      ['It is easy to reread a message and hear something different each time.', 'So the answer is that relationships can feel uncertain when people are afraid to say what they need.'],
      ['Every heart keeps a few memories on repeat.', 'So the answer is that past experiences may be affecting how you feel about love right now.'],
    ],
    statement: [
      ['Love grows best where there is room to be honest.', 'So the answer is: tell someone you care about them, and give yourself the same kindness.'],
      ['You deserve affection that feels calm and mutual.', 'So the answer is: spend time with the people who make you feel appreciated.'],
    ],
  },

  work: {
    yes: [
      ['The work you have put in is starting to show.', 'So the answer is yes, if you keep preparing and speak up about what you can offer.'],
      ['Morning light is coming through the office windows, and new opportunities are appearing.', 'So the answer is yes, the chances look good. Prepare well and keep a backup plan.'],
      ["Every small task you finish adds another brick to your career.", "So the answer is yes, things look promising. Keep track of your progress and be ready to explain what you can offer."]
    ],
    mixed: [
      ['Some opportunities need a little more preparation before they open up.', 'So the answer is not yet. Spend a few days preparing, and ask someone experienced for feedback.'],
    ],
    no: [
      ['There is more than one path through a city this big.', 'So the answer is probably no for now. Keep building your skills and look at other opportunities too.'],
      ["A setback at work can point you toward a different opportunity.", "So the answer is probably no for now. Ask for feedback, adjust your approach, and try again when you are ready."]
    ],
    shouldYes: [
      ['Good work gets easier to stand behind once you write down your achievements.', 'So the answer is yes. Make a short list of your achievements and bring them to the conversation.'],
    ],
    shouldMixed: [
      ['A well-timed move starts with knowing where you stand.', 'So the answer is not yet. Gather more information first, then bring it up when you are ready.'],
    ],
    shouldNo: [
      ['Sometimes the smartest career move is to learn a little more before switching tracks.', 'So the answer is no, not for now. See what you can change where you are before making a big move.'],
    ],
    when: [
      ['Your daily effort is adding up, even on days that feel ordinary.', 'So the answer is over the next few months, as more people see the results of your work.'],
      ['A new opportunity often begins with a single email.', 'So the answer is soon, possibly in the next few weeks. Follow up with people you already know in your field.'],
    ],
    who: [
      ['A good mentor leaves a light on for the people coming up behind them.', 'So the answer is a coworker, teacher, or mentor who has already done something similar to what you want to do.'],
    ],
    action: [
      ['The biggest task on your desk gets smaller once it has a first step.', 'So the answer is: pick your most important task and give it thirty focused minutes today.'],
      ['Even in a city of fast machines, a helpful conversation can change a workday.', 'So the answer is: ask a coworker or mentor for one piece of feedback and put it into practice this week.'],
    ],
    where: [
      ['Interesting work is happening in places beyond the biggest neon signs.', 'So the answer is among people you already know. Ask former coworkers or classmates if they have heard of any opportunities.'],
    ],
    why: [
      ['A crowded calendar can make even a good day feel like too much.', 'So the answer is that your workload or your expectations may be unclear, which makes progress harder to see.'],
      ['It takes time to feel at home in a new routine.', 'So the answer is that you may need more support, clearer feedback, or a change in how the work is shared.'],
    ],
    statement: [
      ['You are allowed to log off and still be proud of your work.', 'So the answer is: choose one useful task for today, finish it, and let yourself take a break.'],
      ['Every skill you have was once something new to you.', 'So the answer is: write down three things you have done well lately and build on those.'],
    ],
  },

  money: {
    yes: [
      ["Small, careful steps make it easier to see where your money is going.", "So the answer is yes, it is possible. Keep track of your spending and set goals that feel realistic for you."],
    ],
    mixed: [
      ["A clearer picture of your money comes from looking at everyday habits.", "So the answer is not yet clear. I cannot predict financial changes, but reviewing your spending this week can help you plan."],
    ],
    no: [
      ["Money is only one measure of a good life.", "So the answer is probably not right away. Focus on steady habits and on spending time with the people and things you value."],
    ],
    shouldMixed: [
      ["The brightest ads on the street will still be there tomorrow.", "So the answer is not yet. Check what you can comfortably afford and take time to think it over."],
    ],
    shouldNo: [
      ["Peace of mind is worth counting, too.", "So the answer is no, not right now. Put your essential needs first and review the decision later."],
    ],
    when: [
      ['Small, steady habits with money become easier to notice over time.', 'So the answer is gradually, over the coming weeks and months. There is no way for me to predict an exact date.'],
    ],
    who: [
      ['Money is easier to talk about with someone who has nothing to sell you.', 'So the answer is someone trustworthy who can listen without pressuring you, or a qualified financial adviser if you need specific advice.'],
    ],
    action: [
      ['A little clarity goes a long way when you are thinking about money.', 'So the answer is: write down what is coming in and what you are spending this week, starting with your basic needs.'],
      ['Not every good evening needs a price tag.', 'So the answer is: look through your recent spending for one expense you can easily skip, and plan a free activity you enjoy.'],
    ],
    where: [
      ['Help with everyday money worries is often closer to home than it seems.', 'So the answer is with a trusted nonprofit financial counselor or a local community support service.'],
    ],
    why: [
      ['Money thoughts have a way of staying switched on late at night.', 'So the answer is that everyday costs and uncertainty can make money feel stressful, and that does not mean you have failed.'],
    ],
    statement: [
      ['You can take money one practical step at a time.', 'So the answer is: list your most immediate needs and deal with the first one. You do not have to sort out everything today.'],
      ['The city always offers something new to buy, but having enough can feel good too.', 'So the answer is: take a calm look at your spending and wait a day before making any nonessential purchase.'],
    ],
  },

  health: {
    yes: [
      ['A gentle pace leaves a little room for better moments.', 'So the answer is yes, if you go gently and give yourself time to rest.'],
    ],
    mixed: [
      ['Feelings and energy rise and fall, and that is part of being human.', 'So the answer is not yet. Take today slowly, and reach out to someone you trust if you need support.'],
    ],
    no: [
      ["Rest is a useful part of taking care of yourself.", "So the answer is no. There is no need to push yourself today; give yourself a quieter day and take care of your needs."],
    ],
    when: [
      ['After a long night, the city wakes up a little at a time.', 'So the answer is gradually, with better moments along the way. If things stay difficult, talk to a doctor or someone you trust.'],
    ],
    who: [
      ['It helps to let someone sit beside you when the day feels heavy.', 'So the answer is someone you trust who listens without judging, along with a health professional if you have concerns.'],
    ],
    action: [
      ['Even the fastest machine needs time to recharge.', 'So the answer is: make room for a quiet break today, drink some water, and set aside one task that can wait.'],
      ['A small comfort can change the feel of a whole evening.', 'So the answer is: do one comforting thing today, like taking a short walk, listening to calming music, or calling a friend.'],
    ],
    where: [
      ['Some of the kindest places are the ones where nothing is expected of you.', 'So the answer is somewhere comfortable and quiet, or with a person who makes you feel supported.'],
    ],
    why: [
      ['It is hard to feel at your best when there is too much on your mind.', 'So the answer is that stress, worry, or a busy schedule could be part of it. Only a health professional can help identify a medical cause.'],
    ],
    statement: [
      ['You deserve the same care you would offer a good friend.', 'So the answer is: go easy on yourself today, and tell someone you trust how you are feeling.'],
      ['Turn the volume of the day down for a moment.', 'So the answer is: take a few slow breaths and do one small thing that makes you feel comfortable.'],
    ],
  },

  creative: {
    yes: [
      ['There is a spark in work that only you would think to make.', 'So the answer is yes. Start now and let the idea improve as you work on it.'],
      ['The first rough version of anything is still a real beginning.', 'So the answer is yes, if you give yourself permission to make an imperfect first draft.'],
    ],
    mixed: [
      ['A good idea sometimes needs another night to settle.', 'So the answer is not yet. Give it a little more work, or show an early version to someone whose feedback you trust.'],
    ],
    no: [
      ['Changing direction does not erase what you have learned.', 'So the answer is probably no in its current form. Try a different approach and keep the parts you love.'],
    ],
    shouldYes: [
      ['The neon studio is humming, and your next idea is ready for a first try.', 'So the answer is yes. Set aside twenty minutes and make something without worrying about getting it perfect.'],
    ],
    when: [
      ['Ideas tend to show up once your hands are busy.', 'So the answer is within the next few days, if you spend a little time creating today.'],
      ['Creative projects grow one small session at a time.', 'So the answer is over the next few weeks. A short daily session will get you further than waiting for inspiration.'],
    ],
    who: [
      ['Every maker needs at least one friendly person in the room.', 'So the answer is someone who creates things themselves and gives honest, encouraging feedback.'],
    ],
    action: [
      ['A blank page looks less intimidating when you only owe it a few minutes.', 'So the answer is: set a timer for fifteen minutes and work on the smallest unfinished part.'],
      ['The city is full of colors and sounds you can borrow for your next idea.', 'So the answer is: go for a walk, note three things that catch your attention, and use one in your work.'],
    ],
    where: [
      ['Creativity likes a corner where it will not be interrupted.', 'So the answer is a place where you can spend half an hour without distractions, like your desk, a library, or a quiet café.'],
    ],
    why: [
      ['It is hard to play freely while expecting every attempt to be perfect.', 'So the answer is that wanting it to be perfect may be making it harder to begin.'],
      ['Even the most creative mind gets tired after too many hours online.', 'So the answer is that you may need a break or some new inspiration before the ideas start flowing again.'],
    ],
    statement: [
      ['Your ideas do not have to be finished to be worth starting.', 'So the answer is: make a small start today and save whatever you come up with for tomorrow.'],
    ],
  },

  people: {
    yes: [
      ['A little patience can make an ordinary conversation feel warmer.', 'So the answer is yes, if everyone is willing to listen to one another.'],
      ['The people in your life remember the small kindnesses.', 'So the answer is yes. Keep showing up with honesty and care.'],
    ],
    mixed: [
      ['Some feelings between people need time to cool down.', 'So the answer is not yet. Give everyone a little space, then try a calm conversation.'],
    ],
    no: [
      ["People do not always agree, even when they care about one another.", "So the answer is probably not all the time. Enjoy the friendly moments and avoid old arguments when you can."],
    ],
    shouldYes: [
      ['A simple check-in can close a surprising amount of distance.', 'So the answer is yes. Send a friendly message or make a short call today.'],
    ],
    shouldMixed: [
      ['A good conversation needs two people who are ready to listen.', 'So the answer is yes, if you both have time to talk calmly.'],
    ],
    shouldNo: [
      ['It is easier to be kind after everyone has had a chance to settle.', 'So the answer is no, not while emotions are high. Wait for a calmer moment and speak honestly then.'],
    ],
    when: [
      ['Shared meals and small laughs bring people closer together.', 'So the answer is soon, possibly within the next few days, if you make the first friendly move.'],
      ['Relationships often improve in small steps rather than all at once.', 'So the answer is gradually, over the next few weeks, through a few patient conversations.'],
    ],
    who: [
      ['Friendship is built from the times people actually show up.', 'So the answer is the friend or family member who listens to you and follows through on what they promise.'],
    ],
    action: [
      ['A calm question can open a door that an argument keeps closed.', 'So the answer is: ask them how they see the situation, listen without interrupting, and then explain how you feel.'],
      ['Most people are glad to receive a sincere invitation.', 'So the answer is: invite someone for coffee, a walk, or a short call this week.'],
    ],
    where: [
      ['It is easier to meet people when you return to the same place.', 'So the answer is a local group, class, or regular meetup where you can see familiar faces again.'],
    ],
    why: [
      ['People who care about each other can still misunderstand each other.', 'So the answer is that you may each be seeing the situation differently without having said so clearly.'],
    ],
    statement: [
      ['The people who matter to us leave little traces in our everyday lives.', 'So the answer is: reach out to one person you care about, or share a favorite memory with someone close.'],
      ['A warm hello costs nothing and can mean a lot.', 'So the answer is: plan a simple moment with someone you enjoy being around.'],
    ],
  },

  decision: {
    yes: [
      ['Two roads can both be worth exploring, but you only need to try one first.', 'So the answer is yes, if this choice still feels right after you have thought through the practical details.'],
    ],
    mixed: [
      ['The map gets clearer when you stop trying to see the whole journey.', 'So the answer is not yet. Give yourself a day to compare your options against what matters most.'],
    ],
    no: [
      ['Staying put for a while can be a decision too.', 'So the answer is no, not for now. Learn a little more before committing to a change.'],
    ],
    when: [
      ['There is rarely a moment when every street is free of traffic.', 'So the answer is within the next few days. Pick a time to decide once you have the most important facts.'],
    ],
    who: [
      ['Good advice comes from people who care how your life actually goes.', 'So the answer is someone who knows you well and will give you an honest opinion without deciding for you.'],
    ],
    action: [
      ['Writing two options down makes them easier to compare.', 'So the answer is: write down the three things that matter most to you and see which option fits them best.'],
      ['Some decisions become clearer after a small experiment.', 'So the answer is: try the smallest reversible version of your preferred option and see how it feels.'],
    ],
    where: [
      ['A change of scenery can help you hear your own thoughts.', 'So the answer is somewhere quiet where you can think without distractions, like a park or a walk around your neighborhood.'],
    ],
    why: [
      ['It is natural to hesitate when a choice really matters to you.', 'So the answer is that you can see good reasons on more than one side, and you want to choose carefully.'],
    ],
    statement: [
      ['You do not need to be completely certain to take a thoughtful step.', 'So the answer is: list your options, cross out anything that goes against your needs, and talk through the rest with someone you trust.'],
    ],
  },

  self: {
    yes: [
      ['You know yourself a little better with every season.', 'So the answer is yes. Give yourself credit for how far you have come, and stay curious about what you need.'],
    ],
    mixed: [
      ['It is normal to have mixed feelings about the same day.', 'So the answer is yes, if you let yourself take it at your own pace.'],
    ],
    no: [
      ['You are more than the opinion you had of yourself this morning.', 'So the answer is not yet. Spend some time noticing what actually makes you feel good.'],
    ],
    when: [
      ['The morning light finds even the quieter parts of the city.', 'So the answer is little by little, starting with small moments over the next few days.'],
    ],
    who: [
      ['You are still learning what you like, and that is perfectly fine.', 'So the answer is someone curious and caring who keeps trying, even when things are uncertain.'],
    ],
    action: [
      ['Sometimes the next step only needs to be big enough for today.', 'So the answer is: pick one small thing you have been putting off and spend ten minutes on it.'],
      ['A busy mind settles a little when thoughts are written down.', 'So the answer is: write down everything on your mind, then choose the one item you can act on today.'],
    ],
    where: [
      ['Home can be a feeling you find in more than one place.', 'So the answer is with the people and activities that let you relax and be yourself.'],
    ],
    why: [
      ['When everything feels important, it can be hard to choose a starting point.', 'So the answer is that you are probably carrying several concerns at once. Try focusing on just one small task.'],
      ['Old routines can stop feeling right long before new ones appear.', 'So the answer is that part of your routine may no longer fit what you want or need.'],
    ],
    statement: [
      ['Speak to yourself the way you would speak to a friend.', 'So the answer is: name one thing you did well today and do something small that you enjoy.'],
      ['You are allowed to figure things out as you go.', 'So the answer is: take one manageable step today and let the rest wait until tomorrow.'],
    ],
  },

  future: {
    yes: [
      ['Beyond tonight’s rain, there are still plenty of ordinary good days.', 'So the answer is yes. Things may improve gradually, and your own actions can help along the way.'],
    ],
    mixed: [
      ['Change usually arrives in small pieces before the big picture shifts.', 'So the answer is not yet, but give it time. Look for small improvements over the coming weeks.'],
    ],
    no: [
      ['The future rarely follows the exact plan, and there is still room for good surprises.', 'So the answer is probably not exactly as you expect. Stay flexible and keep working toward what matters.'],
    ],
    when: [
      ['The next few weeks hold more possibilities than you can see from today.', 'So the answer is over the coming weeks, one small change at a time.'],
    ],
    who: [
      ['Good plans are easier to carry out with company.', 'So the answer is someone reliable who believes in your plans and is willing to help in practical ways.'],
    ],
    action: [
      ['A week feels more manageable when it has one clear priority.', 'So the answer is: choose one priority for the week, finish a small part of it, and make time to see someone you like.'],
    ],
    where: [
      ['There are new sights a few train stops away.', 'So the answer is somewhere nearby that you have never properly explored, starting with an easy day trip.'],
    ],
    why: [
      ['Waiting for news can make time feel slower than it is.', 'So the answer is that some parts of the situation are outside your control, which can make the waiting feel longer.'],
    ],
    statement: [
      ['Tomorrow does not need to be completely planned tonight.', 'So the answer is: choose one thing to look forward to and one practical step you can take this week.'],
    ],
  },

  fun: {
    yes: [
      ['The night market is open, and the arcade lights are blinking just for fun.', 'So the answer is yes, as far as tonight’s playful fortune goes. Enjoy the adventure!'],
    ],
    mixed: [
      ['Even a very confident oracle needs a snack break.', 'So the answer is not yet. There is no sign of it today, but it makes a great story.'],
    ],
    no: [
      ['Some things belong happily in the world of make-believe.', 'So the answer is probably no, but imagining it is half the fun.'],
    ],
    when: [
      ['Somewhere in the city, a jukebox has just picked a ridiculous song.', 'So the answer is sometime during your next free weekend, if you feel like playing along.'],
    ],
    who: [
      ['Every good mystery has a suspiciously cheerful witness.', 'So the answer is the friend who always makes you laugh and is always up for a silly adventure.'],
    ],
    action: [
      ['A little nonsense is good for a long week.', 'So the answer is: turn it into a game and see which of your friends comes up with the funniest idea.'],
    ],
    where: [
      ['The best surprises are often tucked down an ordinary side street.', 'So the answer is somewhere new to you, like a nearby town, a lively night market, or a park you have never visited.'],
      ['Pack a favorite playlist and leave some room for a detour.', 'So the answer is a place that matches the kind of break you need: nature for quiet, or a busy city for new people and food.'],
    ],
    why: [
      ['Curiosity keeps the whole city interesting.', 'So the answer is that unexpected things are fun to think about, and a little curiosity is always welcome.'],
    ],
    statement: [
      ['The oracle has paused the main program for a moment of fun.', 'So the answer is: do something playful today, whether that is dancing to a favorite song or trying a snack you have never had.'],
    ],
  },

  leisure: {
    yes: [
      ['The city looks different on an evening with nothing scheduled.', 'So the answer is yes. Make a simple plan, check how you will get home, and enjoy yourself.'],
      ['A night out can turn into a favorite memory.', 'So the answer is yes, if you feel like doing something new. Bring a favorite playlist or anything else that helps you feel comfortable.'],
    ],
    mixed: [
      ['A good outing is easier to enjoy when you are in the right mood for it.', 'So the answer is yes, if you have time to rest afterward and feel comfortable going.'],
    ],
    no: [
      ['A quiet evening at home can be a treat too.', 'So the answer is not today. Save this outing for another day, or invite someone to join you next time.'],
    ],
    when: [
      ['The weekend lights are already starting to glow.', 'So the answer is soon, possibly this coming weekend. Leave a little free time in your plans.'],
    ],
    who: [
      ['The best trips are with people who laugh when plans change.', 'So the answer is a friend who enjoys the same activities and lets you do things at your own pace.'],
    ],
    action: [
      ['You do not have to go far to have a nice break.', 'So the answer is: choose one activity you have been curious about and set aside an afternoon for it.'],
    ],
    where: [
      ['The night train leaves room by the window for a new view.', 'So the answer is somewhere nearby that you have not explored yet, close enough for an easy trip home.'],
    ],
    why: [
      ['Time away from routine helps you notice what you enjoy.', 'So the answer is that your daily routine may be leaving you with too little time to relax and try new things.'],
    ],
    statement: [
      ['A little free time is worth protecting.', 'So the answer is: put something fun on your calendar this week, even if it is only an hour.'],
    ],
  },

  general: {
    yes: [
      ['The city lights are green, and there is room for a little good luck.', 'So the answer is yes, the odds look favorable. Stay ready to adapt if things change.'],
      ['Good things sometimes begin with a very ordinary morning.', 'So the answer is yes, if you take one practical step toward it.'],
    ],
    mixed: [
      ['The picture is still coming into focus.', 'So the answer is not yet. Wait for a little more information before counting on it.'],
    ],
    no: [
      ['Not every plan works out, and other plans are still possible.', 'So the answer is probably no. Have a backup plan ready, and keep going.'],
    ],
    shouldYes: [
      ['A small new experience can make the whole week feel different.', 'So the answer is yes, go ahead if you feel comfortable and have a plan for getting home safely.'],
    ],
    shouldMixed: [
      ['A moment of thought can save a lot of second-guessing.', 'So the answer is yes, if it feels right to you and you are comfortable with the possible downsides.'],
    ],
    shouldNo: [
      ['You are allowed to say no to something just because it does not feel right.', 'So the answer is no, not today. You can always consider it again later.'],
    ],
    when: [
      ['Some days bring news faster than you expect.', 'So the answer is relatively soon, within the next few days or weeks.'],
      ['Good things do not always arrive on a strict schedule.', 'So the answer is over the next few weeks. Keep an eye out for small signs of progress.'],
    ],
    who: [
      ['The most dependable people are not always the loudest.', 'So the answer is someone who listens, respects your boundaries, and shows up when they say they will.'],
    ],
    action: [
      ['You can only tune in to one song at a time.', 'So the answer is: choose the one task that matters most today and spend twenty minutes on it before checking your phone.'],
      ['A fresh start can fit into an ordinary afternoon.', 'So the answer is: tidy one small space, send one message you have been meaning to send, and then take a proper break.'],
    ],
    where: [
      ['A familiar neighborhood can look new when you take a different street.', 'So the answer is somewhere close by that you have not explored yet, where you can relax and take your time.'],
    ],
    why: [
      ['It is easier to understand a problem after stepping back from it.', 'So the answer is that several small things may be adding up. Write down what happened and look for a pattern.'],
    ],
    statement: [
      ['There is a little room in today for something pleasant.', 'So the answer is: pick one thing that would make today better and do it before the evening is over.'],
      ['The rain has stopped, and the neighborhood is starting to wake up.', 'So the answer is: get some fresh air, play a song you love, and give yourself one easy win today.'],
    ],
  },
  big: BIG_READINGS,
}

export type SpecialReading = {
  id: string
  match: RegExp
  kinds?: readonly Kind[]
  topic?: Topic
  tone: Tone
  readings: readonly ReadingPair[]
}

const BINARY: readonly Kind[] = ['yesno', 'should']

/** Common or sensitive questions that need a more specific answer. First match wins within a kind. */
export const SPECIAL_READINGS: readonly SpecialReading[] = [
  {
    id: 'pet-health',
    match: /\b(cats?|dogs?|kittens?|puppy|pets?|bunny|hamster)\b.*\b(sick|ill|die|dying|death|live long|alive|pain|old|older|vet|health|healthy|okay|ok)\b/,
    tone: 'mixed',
    readings: [
      ['Pets bring a lot of warmth into ordinary days.', 'So the answer is: enjoy your time together and keep caring for your pet. I cannot predict your pet’s health, so ask a veterinarian if you have any concerns.'],
    ],
  },
  {
    id: 'medication',
    match: /\b(should|can|could|shall) (i|we) (take|stop|start|skip|change|quit)\b.*\b(medication|medicine|meds|pills?|prescription)\b/,
    tone: 'mixed',
    readings: [
      ['Health decisions deserve advice from someone who knows your situation.', 'So the answer is not without checking first. Ask your doctor or pharmacist before taking, changing, or stopping any medication.'],
    ],
  },
  // Health and other sensitive subjects: gentle and general.
  {
    id: 'physical-health',
    match: /\b(sick|ill|illness|disease|cancer|diagnos\w*|pain|pains|painful|hurt|hurts|hurting|injur\w*|fever|medication|medicine|meds|pills?|prescri\w*|doctor|surgery|pregnant|pregnancy|symptom\w*|recover\w*|cure|died|dying|weight|diet|hospital|bleed\w*|covid|flu)\b/,
    kinds: BINARY,
    topic: 'health',
    tone: 'mixed',
    readings: [
      ['You deserve care and real answers when something about your health is worrying you.', 'So the answer is not yet clear, because an Oracle cannot predict health. Take care of yourself, and ask a doctor or another health professional if you are concerned.'],
    ],
  },
  {
    id: 'physical-health-open',
    match: /\b(sick|ill|illness|disease|cancer|diagnos\w*|pain|pains|painful|hurt|hurts|hurting|injur\w*|fever|medication|medicine|meds|pills?|prescri\w*|doctor|surgery|pregnant|pregnancy|symptom\w*|recover\w*|cure|weight|diet|hospital|covid|flu)\b/,
    kinds: ['what', 'how', 'statement', 'why', 'when', 'where', 'who'],
    topic: 'health',
    tone: 'yes',
    readings: [
      ['Taking care of yourself is always time well spent.', 'So the answer is: take it easy, and contact a doctor or another health professional about any symptoms or treatment. Seek urgent medical help if you feel seriously unwell.'],
    ],
  },
  {
    id: 'risk-money',
    match: /\b(invest\w*|crypto\w*|bitcoin|stocks?|trading|trade stocks|gambl\w*|bet|betting|lottery|loans?|lend\w*|borrow\w*|mortgage|retire\w*|sell my|sell your)\b/,
    kinds: BINARY,
    topic: 'money',
    tone: 'no',
    readings: [
      ['A fortune cookie is a poor place to get advice about money.', 'So the answer is no, do not make a financial decision based on an Oracle reading. Look into the risks and consider talking to a qualified financial adviser.'],
    ],
  },
  {
    id: 'worry-money',
    match: /\b(lose|losing|lost|loss|broke|bankrupt\w*|evict\w*|rent|debt\w*|bills?|can't afford|cannot afford|poor|worried|worry|money problems)\b/,
    kinds: BINARY,
    topic: 'money',
    tone: 'mixed',
    readings: [
      ['Money worries can feel loud, but you can deal with them one piece at a time.', 'So the answer is no, there is no need to assume the worst. I cannot predict your finances, but if you are worried, list your urgent expenses and talk to someone you trust or a nonprofit financial counselor.'],
    ],
  },
  {
    id: 'afford',
    match: /\b(rent|debt\w*|bills?|afford|broke|bankrupt\w*|evict\w*|money problems)\b/,
    kinds: ['what', 'how', 'statement', 'why', 'when', 'where', 'who'],
    topic: 'money',
    tone: 'yes',
    readings: [
      ['Money worries feel smaller when they are split into separate steps.', 'So the answer is: list your upcoming bills and their due dates, and contact the people you owe early to ask about payment options. A nonprofit counselor or local support service may also help.'],
    ],
  },
  {
    id: 'legal',
    match: /\b(sue|sued|suing|lawsuit|lawyer|attorney|court|legal|custody|divorce|police|arrest\w*|contract|visa|immigration)\b/,
    kinds: BINARY,
    tone: 'mixed',
    readings: [
      ['Important agreements deserve more than a guess from a machine.', 'So the answer is not yet. Get proper advice first: I cannot give legal advice, but a qualified lawyer or a legal aid service can help.'],
    ],
  },
  {
    id: 'legal-open',
    match: /\b(sue|sued|suing|lawsuit|lawyer|attorney|court|legal|custody|divorce|police|arrest\w*|contract|visa|immigration)\b/,
    kinds: ['what', 'how', 'statement', 'why', 'when', 'where', 'who'],
    tone: 'yes',
    readings: [
      ['Keep your papers together and take this one step at a time.', 'So the answer is: gather any relevant documents and talk to a qualified lawyer or a legal aid service.'],
    ],
  },
  {
    id: 'harm',
    match: /\b(revenge|cheat on|cheating on|lie to|steal|hurt (him|her|them|someone|anybody)|hit (him|her|them)|harm (him|her|them)|stalk\w*|drink and drive)\b/,
    kinds: BINARY,
    tone: 'no',
    readings: [
      ['Strong feelings deserve a moment to settle before they turn into actions.', 'So the answer is no. Choose a response that does not hurt anyone, and talk to someone you trust if you need support.'],
    ],
  },

  // Reassurance
  {
    id: 'loved',
    match: /^(am i loved|does anyone love me)$/,
    kinds: ['yesno'],
    tone: 'yes',
    readings: [
      ['Someone thinks of you more often than they say.', 'So the answer is yes, you are loved.'],
    ],
  },
  {
    id: 'alone',
    match: /^(am i|will i (always )?be|will i die) (alone|lonely|unloved|a failure|useless|worthless|a burden|stupid|ugly|unlovable)( forever)?$/,
    kinds: ['yesno'],
    tone: 'yes',
    readings: [
      ['Your worth does not change with a hard day.', 'So the answer is no. Try to speak to yourself as kindly as you would to a friend, and reach out to someone you trust.'],
    ],
  },

  // Worries about unwanted outcomes
  {
    id: 'negative-outcome',
    match: /^(will|am|is|are|could|might|do|does|did|can|would)\b.*\b(fail|failing|fired|laid off|lose my job|get rejected|reject me|hate me|hates me|cheat on me|cheating|dump me|break up with me|leave me|be alone|never)\b/,
    kinds: ['yesno'],
    tone: 'no',
    readings: [
      ['Worry tends to play the same scene over and over, long before anything has happened.', 'So the answer is probably not, although nobody can know for certain. Focus on what you can do today and prepare for other possibilities.'],
    ],
  },
  {
    id: 'what-if-work',
    match: /^what if\b.*\b(job|jobs|work|hired|career|interview)\b/,
    kinds: ['what'],
    tone: 'yes',
    readings: [
      ['Looking for work can feel like sending messages into a very large city.', 'So the answer is: try a few different approaches, like asking contacts for referrals, updating your résumé, and applying to similar roles.'],
    ],
  },
  {
    id: 'what-if',
    match: /^what if\b/,
    kinds: ['what'],
    tone: 'yes',
    readings: [
      ['It is easy to imagine the worst version of a story that has not been written.', 'So the answer is: make a simple backup plan, and ask someone you trust to help you with the next step.'],
    ],
  },

  {
    id: 'self-worth',
    match: /^(am i (lovable|worthy|wanted|enough|good enough)|do i matter|am i worth it|am i (ok|okay)|will i be forgiven|am i a good person)$/,
    kinds: ['yesno'],
    tone: 'yes',
    readings: [
      ['You are allowed to be a work in progress and still be proud of yourself.', 'So the answer is yes. You matter, and you deserve kindness, including from yourself.'],
    ],
  },

  // Specific reassuring and everyday questions
  {
    id: 'ex',
    match: /\b(my ex|ex boyfriend|ex girlfriend|ex-boyfriend|ex-girlfriend|get back together|back together|take him back|take her back)\b/,
    kinds: ['should'],
    tone: 'mixed',
    readings: [
      ['Old feelings can still play like a familiar song.', 'So the answer is not yet. Think about why you separated and whether anything important has changed before deciding to reconnect.'],
    ],
  },
  {
    id: 'ex-outcome',
    match: /\b(my ex|ex boyfriend|ex girlfriend|ex-boyfriend|ex-girlfriend|get back together|back together)\b/,
    kinds: ['yesno'],
    tone: 'no',
    readings: [
      ['Old feelings can still play like a familiar song.', 'So the answer is probably not. Use this time to build a happy life for yourself, and only consider reconnecting if both of you have made real changes.'],
    ],
  },
  {
    id: 'quit',
    match: /^(should|shall) (i|we) (quit|resign|leave my job|leave your job)\b/,
    kinds: ['should'],
    tone: 'mixed',
    readings: [
      ['A new door is easier to walk through when you have checked what is behind it.', 'So the answer is not yet. Look at your other options and make a plan before you give notice.'],
      ["A change of job is easier with a plan and someone to talk it through with.", "So the answer is yes, if you have thought through the costs and have a reasonable plan for what comes next."],
    ],
  },
  {
    id: 'overwork',
    match: /\b(working too (hard|much)|overwork\w*|burn(ed|t)? out|burnout)\b/,
    kinds: BINARY,
    tone: 'yes',
    readings: [
      ['The city may never sleep, but you need to.', 'So the answer is yes, it sounds like a rest would help. Set a clear stopping time today and protect a little time for yourself.'],
      ["You cannot keep giving your best if you never have time to recover.", "So the answer is yes, a break would do you good. Choose what can wait until tomorrow and rest this evening."],
    ],
  },
  {
    id: 'past-decision',
    match: /^(did|was|were|have|has) .*\b(right|wrong|mistake|correct)\b/,
    kinds: ['yesno'],
    tone: 'yes',
    readings: [
      ['Looking back, every choice has a few things you could not have known.', 'So the answer is yes, given what you knew at the time. Keep what you learned and adjust anything you still can.'],
    ],
  },
  {
    id: 'trust',
    match: /^(can|should|could) (i|we) trust\b/,
    kinds: BINARY,
    tone: 'mixed',
    readings: [
      ['Trust is built from small promises that people keep.', 'So the answer is yes, if their actions consistently match their words and they respect your boundaries.'],
    ],
  },
  {
    id: 'hobby',
    match: /\b(hobby|hobbies|learn something new)\b/,
    kinds: BINARY,
    tone: 'yes',
    readings: [
      ['It is never too late to be a beginner at something fun.', 'So the answer is yes. Try it once this week just to see whether you enjoy it.'],
    ],
  },
  {
    id: 'happy',
    match: /^am i happy$/,
    kinds: ['yesno'],
    tone: 'mixed',
    readings: [
      ['Happiness often comes in small moments between busy days.', 'So the answer is yes, if there are moments in your day that feel good to you. Notice those moments and make room for more of them.'],
    ],
  },
  {
    id: 'other-feelings',
    match: /^(does|do|is|are|did) (he|she|they|my crush) (like|likes|love|loves|miss|misses|thinking about|think about) (me|you)$|^ (never)$/,
    kinds: ['yesno'],
    tone: 'mixed',
    readings: [
      ['Nobody can read another person’s heart from across the room, not even an oracle.', 'So the answer is yes, if they keep making time for you and show interest through their actions. The surest way to know is to talk to them.'],
      ["Affection is often easier to notice in small, repeated actions.", "So the answer is not yet clear. Notice whether this person makes an effort to spend time with you, and talk openly if you feel comfortable."],
    ],
  },
  {
    id: 'marriage',
    match: /\b(marry|married|marriage|wedding|propose)\b/,
    kinds: ['yesno'],
    tone: 'mixed',
    readings: [
      ['A lasting partnership grows from everyday choices made by two people.', 'So the answer is yes, if you both want the same future and can talk openly about it.'],
      ["A shared future is something two people choose together, day by day.", "So the answer is not yet clear. Talk honestly with each other about marriage and see whether you want the same things."],
    ],
  },
  {
    id: 'family-understand',
    match: /^(do|does|will|can) (my )?(parents|mom|mum|dad|mother|father|family|sister|brother|grandparents) (understand|love|care about|forgive) me$/,
    kinds: ['yesno'],
    tone: 'mixed',
    readings: [
      ['People can love each other and still struggle to find the right words.', 'So the answer is yes, if you start with a calm conversation about one thing that matters to you.'],
      ["Families do not always understand each other right away.", "So the answer is not yet. Try telling them about one feeling at a time and give them a chance to listen."],
    ],
  },
  {
    id: 'share',
    match: /\b(share|publish|post|release|submit)\b/,
    kinds: BINARY,
    topic: 'creative',
    tone: 'yes',
    readings: [
      ['Sharing your work does not require it to be perfect.', 'So the answer is yes. Share it with a few people you trust first, or put it out into the world and see what you learn.'],
    ],
  },
  {
    id: 'kind-contact',
    match: /^should (i|we) (call|visit|hug|thank|apologize to|forgive|write to) (my |your )?(mom|mum|dad|mother|father|parents|grandma|grandmother|grandpa|grandfather|sister|brother|family|friend|best friend)\b/,
    kinds: ['should'],
    tone: 'yes',
    readings: [
      ['A familiar voice can make the whole day feel a little warmer.', 'So the answer is yes. A short, friendly call or message is a lovely way to reach out.'],
    ],
  },
  {
    id: 'purchase',
    match: /^(should|shall) (i|we) (buy|purchase|order|get)\b.*\b(car|house|home|phone|laptop|apartment|bike|computer)\b/,
    kinds: ['should'],
    topic: 'money',
    tone: 'mixed',
    readings: [
      ['New things shine brightly under the showroom lights.', 'So the answer is yes, if you really need it and can comfortably afford it. Compare a few options before you decide.'],
    ],
  },
  {
    id: 'raise',
    match: /\b(ask\w* for a raise|ask\w* for a promotion)\b/,
    kinds: BINARY,
    tone: 'yes',
    readings: [
      ['Your contributions are easier to talk about when you have examples ready.', 'So the answer is yes, if you have prepared a few examples of your work and your manager has time to talk.'],
      ["Your work speaks more clearly when you can point to specific results.", "So the answer is yes. Pick a calm moment, explain what you have contributed, and ask directly."],
    ],
  },

  // Open questions with specific needs
  {
    id: 'need-to-hear',
    match: /\bwhat do i need to hear\b|\btell me something good\b|\bencourage me\b|\bcheer me up\b|\bgood news\b/,
    tone: 'yes',
    readings: [
      ['You have made it through every day so far, including some difficult ones.', 'So the answer is: you are doing better than you think. Take a moment today to enjoy something you like.'],
      ["Even a rainy street reflects a few bright lights.", "So the answer is: you deserve some time to rest and enjoy yourself. You do not need to earn every moment of happiness."],
    ],
  },
  {
    id: 'purpose',
    match: /\b(my purpose|meaning of (my )?life|what should i do with my life)\b/,
    kinds: ['what'],
    tone: 'yes',
    readings: [
      ['A sense of purpose often grows from doing things you enjoy and helping people you care about.', 'So the answer is: try a few activities that interest you, and notice which ones leave you feeling useful and happy.'],
    ],
  },
  {
    id: 'overthinking',
    match: /\b(overthink\w*|stop worrying|racing thoughts|stop thinking)\b/,
    kinds: ['how', 'what', 'statement'],
    tone: 'yes',
    readings: [
      ['Thoughts get quieter when they have somewhere to land.', 'So the answer is: write your worries down, pick one you can act on, and then distract yourself with a walk, music, or a conversation.'],
    ],
  },
  {
    id: 'new-friends',
    match: /\b(make|making|meet|meeting|find|finding) (new |more )?(friends|people)\b/,
    kinds: ['how', 'what'],
    tone: 'yes',
    readings: [
      ['Most friendships begin with a second conversation.', 'So the answer is: join a group or class for something you enjoy, go a few times, and invite someone there for a coffee.'],
      ["A friendly hello can be the start of something good.", "So the answer is: start a short conversation with someone who shares an interest, then suggest meeting again if you enjoy talking."],
    ],
  },
  {
    id: 'argument',
    match: /\b(argument|argue|argued|arguing|fight|fighting|fought|conflict|mad at|angry at|disagree\w*)\b/,
    kinds: ['how', 'what', 'statement'],
    tone: 'yes',
    readings: [
      ['After a disagreement, a gentle start can change the whole conversation.', 'So the answer is: wait until you are both calm, say how you felt without blaming them, and ask to hear their side.'],
    ],
  },
  {
    id: 'sleep',
    match: /\b(sleep|asleep|insomnia|awake|nap)\b/,
    kinds: ['why'],
    topic: 'health',
    tone: 'yes',
    readings: [
      ['The city outside may be quiet while your thoughts are still awake.', 'So the answer is that stress, too much screen time, caffeine, or an irregular schedule could be keeping you awake. If it keeps happening, consider talking to a doctor.'],
      ["Rain on the window reminds the whole city to slow down.", "So the answer is that your mind may still be busy with the day’s events. Writing down tomorrow’s tasks can help you settle; if sleep problems continue, talk to a doctor."],
    ],
  },
  {
    id: 'sleep-action',
    match: /\b(sleep|asleep|insomnia|nap)\b/,
    kinds: ['how', 'what', 'statement'],
    topic: 'health',
    tone: 'yes',
    readings: [
      ['Even the neon signs look softer when it is time to rest.', 'So the answer is: put your screens away for a while, dim the lights, and do something calm like reading or listening to quiet music.'],
    ],
  },
  {
    id: 'tired',
    match: /\b(tired|exhausted|fatigue\w*|no energy)\b/,
    kinds: ['why'],
    topic: 'health',
    tone: 'yes',
    readings: [
      ['Your energy is not an endless battery.', 'So the answer is that you may need more rest after a busy or stressful stretch. If the tiredness continues, it is worth mentioning to a doctor.'],
    ],
  },
  {
    id: 'stuck',
    match: /\bstuck\b/,
    kinds: ['why'],
    tone: 'yes',
    readings: [
      ['The same streets can look different when you finally take a new turn.', 'So the answer is that the next step may feel too big or unclear, or you may simply need a break. Try making the task much smaller.'],
      ["Waiting for the perfect moment can keep you standing at the same crossing.", "So the answer is that you may be waiting to feel completely certain before starting. Try a small first step and see what you learn."],
    ],
  },
  {
    id: 'love-hard',
    match: /\b(find|finding|meet|meeting|dating)\b.*\b(love|someone|partner|relationship|hard)\b|\bwhy\b.*\b(single|lonely)\b/,
    kinds: ['why'],
    topic: 'love',
    tone: 'yes',
    readings: [
      ['Two people need the right moment and a willingness to get to know each other.', 'So the answer is that finding love takes time, and both people need to be ready and interested. That does not mean anything is wrong with you.'],
    ],
  },
  {
    id: 'creative-block',
    match: /\b(writer's block|writers block|creative block|blocked|no inspiration|uninspired)\b/,
    kinds: ['why'],
    tone: 'yes',
    readings: [
      ['Sometimes the mind needs new sights and sounds before it offers new ideas.', 'So the answer is that you may be tired or putting too much pressure on yourself. Take a short break, then make something small just for fun.'],
    ],
  },
  {
    id: 'finish-project',
    match: /\b(finish|complete|finishing)\b/,
    kinds: ['how', 'what'],
    topic: 'creative',
    tone: 'yes',
    readings: [
      ['The last stretch of a project is easier when you know what “done” looks like.', 'So the answer is: decide what remains to be done, split it into small tasks, and complete one of them today.'],
    ],
  },
  {
    id: 'save-money',
    match: /\b(save|saving|spend less|budget\w*)\b/,
    kinds: ['how', 'what'],
    topic: 'money',
    tone: 'yes',
    readings: [
      ['A few coins dropped into the same jar eventually make a difference.', 'So the answer is: check your recent spending, cancel anything you no longer use, and set a small savings goal that feels comfortable.'],
      ["Waiting a little before buying something often makes the choice clearer.", "So the answer is: wait a day before making nonessential purchases, and see which ones you still want afterward."],
    ],
  },
  {
    id: 'missing',
    match: /\b(miss|missing|missed) (my |your )?(mom|mum|dad|mother|father|grandma|grandmother|grandpa|grandfather|grandparents|sister|brother|family|friend|him|her|them)\b|\b(grief|grieving|passed away|bereave\w*)\b/,
    kinds: ['statement', 'why', 'how', 'what'],
    tone: 'yes',
    readings: [
      ['Missing someone is a sign of how much they mean to you.', 'So the answer is: let yourself feel it, and share a favorite memory with someone who understands.'],
    ],
  },
  {
    id: 'who-self',
    match: /^who am i\b/,
    kinds: ['who'],
    tone: 'yes',
    readings: [
      ['People keep changing, and each version of you is still really you.', 'So the answer is someone who is still growing and learning, with qualities that are yours alone.'],
    ],
  },
  {
    id: 'when-action',
    match: /^(when|how soon) (should|shall|do i need to|can i start)\b/,
    kinds: ['when'],
    tone: 'yes',
    readings: [
      ['You will find it easier to act once you have a little quiet time.', 'So the answer is in the next few days, once you have had a little time to prepare and feel calm.'],
    ],
  },
  {
    id: 'travel',
    match: /\b(travel|trip|vacation|holiday|visit|go on holiday)\b/,
    kinds: ['where'],
    tone: 'yes',
    readings: [
      ['The night train leaves room by the window for a new view.', 'So the answer is somewhere that gives you the kind of break you need: a quiet place in nature to rest, or a new city to explore.'],
    ],
  },
  {
    id: 'belong',
    match: /\bbelong\b/,
    kinds: ['where'],
    tone: 'yes',
    readings: [
      ['Belonging feels like being able to put down your guard.', 'So the answer is anywhere you can be yourself with people who welcome you, whether that is home, a favorite café, or a group that shares your interests.'],
    ],
  },
  {
    id: 'help',
    match: /^(help|help me|please help|i need help|need help|sos)$/,
    tone: 'yes',
    readings: [
      ['It takes courage to ask for help.', 'So the answer is: start by telling one person you trust what is going on. If you are in immediate danger, contact your local emergency services.'],
    ],
  },
  {
    id: 'animals',
    match: /\b(cats?|dogs?|kittens?|puppy|pets?)\b.*\b(government|plotting|scheming|secretly|secret|rules?|runs?|world|planning)\b/,
    kinds: BINARY,
    tone: 'mixed',
    readings: [
      ['Every pet has the confident air of someone who owns the entire apartment.', 'So the answer is probably no, but your pet clearly runs the household. Give them a treat and enjoy the company.'],
    ],
  },
  {
    id: 'exam',
    match: /\b(exams?|tests?|quiz|midterms?|finals)\b/,
    kinds: ['yesno'],
    topic: 'work',
    tone: 'yes',
    readings: [
      ['Studying a little at a time makes a big subject feel manageable.', 'So the answer is yes, if you review the main points before the exam and get a good night’s rest.'],
    ],
  },
  {
    id: 'cat-joke',
    match: /\b(cats?|dogs?|kittens?|puppy|pets?)\b.*\b(government|plotting|scheming|secretly|secret)\b/,
    kinds: BINARY,
    tone: 'no',
    readings: [
      ['Every pet has the confident air of someone who owns the entire apartment.', 'So the answer is probably no, but your pet clearly runs the household. Give them a treat and enjoy the company.'],
    ],
  },
  {
    id: 'creative-career',
    match: /\b(turn|turning|make|making)\b.*\b(art|music|writing|painting|hobby|songs?)\b.*\b(career|job|living)\b/,
    kinds: BINARY,
    topic: 'creative',
    tone: 'mixed',
    readings: [
      ['Many creative careers begin as a project made after hours.', 'So the answer is yes, if you build an audience and try a few small paid projects before relying on it for income.'],
    ],
  },
  {
    id: 'about-friend',
    match: /\bwhat (should|can|could) i do about my (best )?friend\b/,
    kinds: ['what'],
    tone: 'yes',
    readings: [
      ['An honest, friendly conversation can clear up a lot.', 'So the answer is: reach out to your friend, tell them what is on your mind, and ask how they have been doing.'],
    ],
  },

  {
    id: 'lost-item',
    match: /^where (is|are|did i (put|leave)) my (keys|phone|wallet|glasses|bag|purse|passport|charger|headphones|ring)\b/,
    kinds: ['where'],
    tone: 'yes',
    readings: [
      ['Lost things are often hiding in plain sight, even in a city full of surprises.', 'So the answer is probably somewhere you used it recently. Retrace your steps and check the places where you usually leave it.'],
    ],
  },
  {
    id: 'food',
    match: /\bwhat (should|can|could|shall) (i|we) (eat|cook|have for (dinner|lunch|breakfast))\b/,
    kinds: ['what'],
    tone: 'yes',
    readings: [
      ['The smell of a good meal can make any evening feel like home.', 'So the answer is: check what you already have at home and make a simple, comforting meal, or try a local restaurant if you feel like going out.'],
    ],
  },
  {
    id: 'when-past',
    match: /^when (was|were|did) /,
    kinds: ['when'],
    tone: 'yes',
    readings: [
      ['Old memories become clearer when you give yourself a moment to look back.', 'So the answer is sometime in the past that I cannot identify exactly. Try looking through old photos, messages, or notes to jog your memory.'],
    ],
  },
  {
    id: 'past-other',
    match: /^(did|was|were) (he|she|they|we|you|it)\b/,
    kinds: ['yesno'],
    tone: 'mixed',
    readings: [
      ['Yesterday’s events are easier to verify than tomorrow’s.', 'So the answer is not yet something I can confirm. Check your messages or ask the people involved if you need to know what happened.'],
    ],
  },
  {
    id: 'self-forgive',
    match: /\bforgive myself\b/,
    kinds: BINARY,
    tone: 'yes',
    readings: [
      ['Making a mistake does not erase all the good you have done.', 'So the answer is yes. Learn from what happened, make amends if you can, and allow yourself to move forward.'],
    ],
  },
  {
    id: 'who-hurt',
    match: /^who (broke|hurt|cheated|betrayed)\b/,
    kinds: ['who'],
    tone: 'yes',
    readings: [
      ['Hurt feelings deserve time and kindness, too.', 'So the answer is someone whose actions disappointed you. Talk through what happened with a trusted friend if it would help you feel better.'],
    ],
  },
]

export const CHOICE_READINGS: readonly ReadingPair[] = [
  ['Both paths are lit, and neither one closes off every other possibility.', 'So the answer is: choose the option that feels better for your everyday life. If they seem equal, try one first and see if you can switch later.'],
  ['Some choices are smaller than the time we spend thinking about them.', 'So the answer is: go with the option you would still be happy with a week from now. Either way, you will learn something.'],
]

export const EMPTY_READINGS: readonly ReadingPair[] = [
  ['The screen is glowing softly, ready for whatever is on your mind.', 'So the answer is: do one useful thing today, then reward yourself with a song, a snack, or a little rest.'],
  ['A quiet morning in the city is a good time to decide what matters.', 'So the answer is: send a kind message to someone and spend a few minutes doing something just for yourself.'],
]
