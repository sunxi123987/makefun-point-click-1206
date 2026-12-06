// dialogue.js — every conversation. Pip the gull remembers what Mara
// has done: what he says depends on the flags, so the same bird is a
// different conversation before and after the sardine.
import { hasItem, removeItem, addItem, say, narrate } from './state.js';

export function pipDialogue(state) {
  if (!state.flags.metPip) {
    state.flags.metPip = true;
    if (hasItem(state, 'sardine')) {
      return say(state, 'Pip the Gull',
        'Squawk! Is that a sardine? A fish for a spark, keeper — them\u2019s the rules. Hand it over and I\u2019ll drop you a sun-flint, fresh from the storm.',
        [
          { label: 'Give Pip the sardine', run: giveSardine },
          { label: 'Keep the sardine for now', run: (s) => say(s, 'Mara', 'Not yet, Pip. A keeper never trades hungry.') },
        ]);
    }
    return say(state, 'Pip the Gull',
      'Squawk! The lamp\u2019s dark, keeper, and the tide-ship comes at dusk. Bring me a fish and I\u2019ll bring you a spark. Them\u2019s the rules.',
      [{ label: '“A fish for a spark. Got it.”', run: (s) => say(s, 'Mara', 'Somewhere around here there\u2019s a bucket of sardines. I\u2019ll be back, Pip.') }]);
  }
  if (state.flags.fedPip) {
    if (state.flags.lampLit) {
      return say(state, 'Pip the Gull',
        'Squawk! She burns! Told you, keeper — a fish for a spark, and the whole sea says thank you.',
        [{ label: '“Thank you, Pip.”', run: (s) => { s.dialogue = null; } }]);
    }
    return say(state, 'Pip the Gull',
      'Squawk! You\u2019ve got the flint, keeper. Oil in the lamp, spark on the wick — what are you waiting for, sunrise?',
      [{ label: '“On my way, Pip.”', run: (s) => { s.dialogue = null; } }]);
  }
  if (hasItem(state, 'sardine')) {
    return say(state, 'Pip the Gull',
      'Squawk! That sardine smells like a deal. Hand it over, keeper.',
      [
        { label: 'Give Pip the sardine', run: giveSardine },
        { label: 'Not yet', run: (s) => say(s, 'Mara', 'Patience, Pip. I\u2019m still thinking.') },
      ]);
  }
  return say(state, 'Pip the Gull',
    'Squawk! No fish, no spark. Check the bucket by the crates, keeper — I saw you leave one there.',
    [{ label: '“The bucket. Right.”', run: (s) => { s.dialogue = null; } }]);
}

function giveSardine(state) {
  removeItem(state, 'sardine');
  addItem(state, 'flint');
  state.flags.fedPip = true;
  state.flags.hasFlint = true;
  say(state, 'Pip the Gull',
    'Squawk! A pleasure doing business! *He drops a warm, glowing flint at your feet.* There\u2019s your spark, keeper. Don\u2019t waste it.',
    [{ label: 'Take the sun-flint', run: (s) => { s.dialogue = null; narrate(s, 'Sun-flint added to your pack. The lamp-room door is waiting.'); } }]);
}

export function introDialogue(state) {
  return say(state, 'Mara',
    'The lamp is dark, and the tide-ship comes at dusk. Key on the post, oil on the crate, and Pip owes me a spark. Let\u2019s get this light burning again.',
    [{ label: 'Begin', run: (s) => { s.dialogue = null; } }]);
}

export function logbookDialogue(state) {
  state.flags.readLogbook = true;
  return say(state, 'Keeper\u2019s Logbook',
    '\u201cDay 214: The lamp drinks a can of oil a night. Day 215: A gull stole my lunch. Day 216: If the lamp ever goes dark, remember — oil first, then a spark, never the other way round.\u201d',
    [{ label: 'Close the logbook', run: (s) => { s.dialogue = null; } }]);
}
