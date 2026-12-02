import { INTERIOR_ORIGIN } from './farmhouseInterior';
import type {
  DialogueSession,
  InventoryState,
  WeatherType,
  WifeActivity,
  WifeMemoryState,
} from './types';

export interface WifeRoutineSchedule {
  activity: WifeActivity;
  label: string;
  targetX: number;
  targetZ: number;
  facingYaw: number;
}

export interface WifeDialogueContext {
  timeOfDayHours: number;
  dayCount: number;
  weather: WeatherType;
  animalCount: number;
  cropsGrowingOrReady: number;
  inventory: InventoryState;
  builtCount: number;
}

export function getRelationshipTier(
  affection: number
): WifeMemoryState['relationshipTier'] {
  if (affection >= 85) return 'Deeply Devoted';
  if (affection >= 65) return 'Close Partners';
  return 'Warm Spouse';
}

export function createInitialWifeMemory(): WifeMemoryState {
  return {
    name: 'Claire',
    activity: 'cooking',
    activityLabel: 'Preparing Breakfast',
    affection: 58,
    relationshipTier: 'Warm Spouse',
    conversationsCount: 0,
    greetedToday: false,
    fedMealToday: false,
    topicsDiscussed: [],
    giftsGiven: 0,
    lastMoodNote: 'Happy to settle into Grandpa’s farmhouse with you.',
  };
}

export function getWifeRoutine(hours: number, elapsedSec: number): WifeRoutineSchedule {
  const ox = INTERIOR_ORIGIN.x;
  const oz = INTERIOR_ORIGIN.z;

  if (hours >= 6 && hours < 10.5) {
    return {
      activity: 'cooking',
      label: 'Preparing Breakfast',
      targetX: ox + 4.35,
      targetZ: oz - 3.15,
      facingYaw: Math.PI,
    };
  }
  if (hours >= 10.5 && hours < 14.5) {
    const sway = Math.sin(elapsedSec * 0.22);
    return {
      activity: 'cleaning',
      label: 'Tidying the Living Room',
      targetX: ox + (sway > 0 ? 1.4 : -2.65),
      targetZ: oz + (sway > 0 ? 0.55 : 2.75),
      facingYaw: sway > 0 ? 0.8 : -0.9,
    };
  }
  if (hours >= 14.5 && hours < 17.5) {
    return {
      activity: 'relaxing',
      label: 'Relaxing by the Hearth',
      targetX: ox - 3.25,
      targetZ: oz + 3.0,
      facingYaw: -Math.PI * 0.45,
    };
  }
  if (hours >= 17.5 && hours < 20.5) {
    return {
      activity: 'supper',
      label: 'Cooking Ranch Supper',
      targetX: ox + 4.8,
      targetZ: oz - 2.1,
      facingYaw: Math.PI * 0.5,
    };
  }
  return {
    activity: 'resting',
    label: 'Unwinding in the Bedroom',
    targetX: ox - 3.2,
    targetZ: oz - 2.75,
    facingYaw: -Math.PI * 0.5,
  };
}

function getGiftOption(inv: InventoryState): { item: 'milk' | 'eggs' | 'vegetables'; label: string } | null {
  if (inv.milk > 0) return { item: 'milk', label: 'Give Fresh Milk (+10 Affection)' };
  if (inv.eggs > 0) return { item: 'eggs', label: 'Give Farm Eggs (+10 Affection)' };
  if (inv.vegetables > 0) return { item: 'vegetables', label: 'Give Fresh Vegetables (+10 Affection)' };
  return null;
}

function buildStandardChoices(state: WifeMemoryState, ctx: WifeDialogueContext) {
  const gift = getGiftOption(ctx.inventory);
  const choices = [
    { id: 'ask_day', label: 'Ask how her day is going' },
    { id: 'share_ranch', label: 'Share updates from the ranch' },
    { id: 'ask_memory', label: 'Talk about our future dreams' },
    { id: 'dance', label: 'Dance together by the fireplace' },
    { id: 'kiss', label: 'Give Claire a tender kiss' },
    {
      id: 'share_meal',
      label: state.fedMealToday
        ? 'Already shared a warm meal today'
        : 'Share a warm meal together (+HP & Stamina)',
      disabled: state.fedMealToday,
    },
    { id: 'sleep_together', label: 'Rest together in bed until morning' },
  ];
  if (gift) {
    choices.push({ id: `gift_${gift.item}`, label: gift.label });
  }
  choices.push({ id: 'goodbye', label: 'Head back to chores' });
  return choices;
}

export function buildDialogueSession(
  state: WifeMemoryState,
  ctx: WifeDialogueContext
): DialogueSession {
  let greeting = '';
  const weatherNote =
    ctx.weather === 'rain'
      ? 'With that rain outside, I put an extra log on the hearth so you can dry off.'
      : ctx.weather === 'breezy'
      ? 'I could feel the valley breeze through the porch shutters all afternoon.'
      : 'The sunshine pouring through the kitchen windows makes the whole farmhouse glow.';

  if (!state.greetedToday) {
    if (ctx.timeOfDayHours < 11) {
      greeting = `Good morning, sweetheart! Welcome home on Day ${ctx.dayCount}. ${weatherNote}`;
    } else if (ctx.timeOfDayHours < 17.5) {
      greeting = `Welcome back inside! I heard the front door latch. ${weatherNote}`;
    } else {
      greeting = `Evening, love—you worked hard out on the ranch today. ${weatherNote}`;
    }
  } else if (state.conversationsCount > 3 && state.affection >= 70) {
    greeting = `It’s always the best part of my day when you step back inside. What’s on your mind?`;
  } else {
    greeting = `Still taking a breather inside? I’m right here if you want to chat, dance, or rest.`;
  }

  return {
    speaker: state.name,
    relationshipTier: state.relationshipTier,
    affection: state.affection,
    activityLabel: state.activityLabel,
    text: greeting,
    choices: buildStandardChoices(state, ctx),
  };
}

export interface DialogueOutcome {
  session: DialogueSession | null;
  affectionDelta: number;
  topicTag?: string;
  restoreMeal?: boolean;
  restUntilMorning?: boolean;
  consumeGift?: 'milk' | 'eggs' | 'vegetables';
  moodNote?: string;
}

export function handleDialogueChoice(
  choiceId: string,
  state: WifeMemoryState,
  ctx: WifeDialogueContext
): DialogueOutcome {
  if (choiceId === 'goodbye') {
    return {
      session: null,
      affectionDelta: 0,
      moodNote: 'Sent you off with a warm smile.',
    };
  }

  let reply = '';
  let affectionDelta = 3;
  let topicTag: string | undefined;
  let restoreMeal = false;
  let restUntilMorning = false;
  let consumeGift: 'milk' | 'eggs' | 'vegetables' | undefined;
  let moodNote = state.lastMoodNote;

  if (choiceId === 'ask_day') {
    topicTag = 'daily_routine';
    if (state.activity === 'cooking' || state.activity === 'supper') {
      reply =
        state.activity === 'cooking'
          ? `I’ve been whisking batter and simmering oats on the iron stove—everything smells like cinnamon and fresh cream.`
          : `Supper is bubbling away in the copper pot! Nothing beats a warm country stew after tending livestock.`;
    } else if (state.activity === 'cleaning') {
      reply =
        `I swept the porch dust off the woven rug and aired out the cushions. This old farmhouse really shines when we care for it.`;
    } else if (state.activity === 'relaxing') {
      reply =
        `I made a pot of chamomile tea and sat beside the hearth for a bit. Watching the ranch grow from the window feels peaceful.`;
    } else {
      reply = `Getting ready to wind down for the night. Don’t stay out too late in the fields without resting, alright?`;
    }
    moodNote = 'Appreciated you asking about her day.';
  } else if (choiceId === 'share_ranch') {
    topicTag = 'ranch_updates';
    affectionDelta = 4;
    if (ctx.animalCount >= 12) {
      reply = `${ctx.animalCount} animals out in the pastures already! Grandpa would be grinning ear to ear seeing the ranch bustling like this.`;
    } else if (ctx.builtCount > 0) {
      reply = `I noticed the new construction out in the yard! Every upgrade makes our homestead look more prosperous.`;
    } else if (ctx.cropsGrowingOrReady > 0) {
      reply = `${ctx.cropsGrowingOrReady} crop plots thriving out south—if you harvest wheat or veggies, bring a basket inside anytime!`;
    } else {
      reply = `Even quiet mornings on the farm matter. Take Chestnut for a ride down to Willowbrook whenever you want fresh air.`;
    }
    moodNote = 'Excited to hear how the ranch is growing.';
  } else if (choiceId === 'ask_memory') {
    topicTag = 'future_dreams';
    affectionDelta = 5;
    reply = `I dream of expanding our orchards, planting sweet berries by the pond, and watching this ranch become a legendary home for our family.`;
    moodNote = 'Shared sweet dreams about building a wonderful future together.';
  } else if (choiceId === 'dance') {
    topicTag = 'dancing';
    affectionDelta = 8;
    reply = `(Grabbing your hands as the fiddle tune plays softly in her heart) Spinning with you by the stone hearth makes all the hard ranch work worthwhile!`;
    moodNote = 'Shared a joyful, romantic dance together by the glowing fireplace.';
  } else if (choiceId === 'kiss') {
    topicTag = 'kissing';
    affectionDelta = 10;
    reply = `(Leaning in for a tender, loving kiss) You always know how to make me feel cherished. I love you so much.`;
    moodNote = 'Shared a deeply affectionate and tender kiss.';
  } else if (choiceId === 'share_meal') {
    if (!state.fedMealToday) {
      restoreMeal = true;
      affectionDelta = 6;
      topicTag = 'shared_meal';
      reply = `Pull up a chair at the dining table! Here’s warm sourdough, fresh butter, and hot tea. You look stronger already.`;
      moodNote = 'Cooked a nourishing meal together at the dining table.';
    } else {
      affectionDelta = 0;
      reply = `We already ate together today, dear—save room for tomorrow morning’s fresh skillet breakfast!`;
    }
  } else if (choiceId === 'sleep_together') {
    restUntilMorning = true;
    affectionDelta = 12;
    topicTag = 'sleeping_together';
    reply = `(Cuddling closely in the wooden double bed as the hearth embers glow softly) Sweet dreams, my love... We’ll wake up refreshed for a brand new day on the ranch.`;
    moodNote = 'Rested peacefully together in bed until morning.';
  } else if (choiceId.startsWith('gift_')) {
    const item = choiceId.replace('gift_', '') as 'milk' | 'eggs' | 'vegetables';
    if (ctx.inventory[item] > 0) {
      consumeGift = item;
      affectionDelta = 10;
      topicTag = `gift_${item}`;
      const itemText =
        item === 'milk'
          ? 'fresh milk pitcher'
          : item === 'eggs'
          ? 'basket of farm-fresh eggs'
          : 'crisp garden vegetables';
      reply = `Oh, you brought a ${itemText} straight from the farm! That’s so thoughtful—I’ll use this right away in tonight’s baking.`;
      moodNote = `Delighted by your gift of fresh ${item}.`;
    }
  }

  const nextAffection = Math.min(100, state.affection + affectionDelta);
  const nextTier = getRelationshipTier(nextAffection);

  const previewState: WifeMemoryState = {
    ...state,
    affection: nextAffection,
    relationshipTier: nextTier,
    fedMealToday: state.fedMealToday || restoreMeal,
  };

  return {
    session: {
      speaker: state.name,
      relationshipTier: nextTier,
      affection: nextAffection,
      activityLabel: state.activityLabel,
      text: reply,
      choices: buildStandardChoices(previewState, {
        ...ctx,
        inventory: consumeGift
          ? { ...ctx.inventory, [consumeGift]: Math.max(0, ctx.inventory[consumeGift] - 1) }
          : ctx.inventory,
      }),
    },
    affectionDelta,
    topicTag,
    restoreMeal,
    restUntilMorning,
    consumeGift,
    moodNote,
  };
}
