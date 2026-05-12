// src/server/modmind/classifier.ts
import type { Classification, ViolationType, Severity } from '../../shared/api';

const SIGNALS: Record<ViolationType, string[]> = {
  spam: [
    // Direct solicitation
    'buy now', 'click here', 'dm me for', 'promo code', 'discount code',
    'limited time offer', 'affiliate', 'upvote if',
    // Follower/subscriber farming
    'free followers', 'gain followers', 'get followers', 'grow followers',
    'followers and', 'number of followers', 'reach me a good number',
    'subscribe to my', 'subscribe now', 'check out my channel',
    'check my profile', 'link in bio', 'click the link in my bio',
    'my bio for', 'exclusive deals',
    // Money making
    'make money', 'earn money', 'earn cash', 'make me earn',
    'make cash', 'investment opportunity', 'passive income',
    'financial freedom', 'work from home', 'make $',
    // Self promotion
    'follow me', 'follow my', 'my youtube', 'my instagram',
    'my tiktok', 'my channel', 'my page', 'my store',
    'check out my', 'visit my', 'my new product',
  ],

  harassment: [
    // Threats
    'kill yourself', 'kys', 'hope you die', 'you should die',
    'go kill', 'end your life', 'i will kill', 'i want you dead',
    'you deserve to die', 'hope you get hurt',
    // Threats of finding
    'i will find you', 'i know where you live', 'i know where you are',
    'watch your back', 'coming for you',
    // Doxxing
    'dox', 'doxx', 'your address', 'your location', 'where you live',
    'your phone number', 'your real name',
    // Extreme insults
    'worthless piece', 'piece of trash', 'piece of garbage',
    'you are nothing', 'nobody likes you', 'everyone hates you',
    // Self harm encouragement
    'sending threats', 'reported you to', 'swat',
  ],

  ban_evasion: [
    // Direct admission
    'back again', 'they banned me', 'got banned', 'was banned',
    'banned unfairly', 'banned for no reason', 'banned from',
    'my old account', 'previous account', 'old account was',
    'used to be', 'formerly known as',
    // New account signals
    'new account', 'created this account', 'just made this account',
    'alt account', 'alternative account', 'second account',
    'just made this to', 'made this account because',
    // Circumvention
    'ban evasion', 'evading ban', 'bypassing ban',
    'got around the ban', 'around the ban',
  ],

  misinformation: [
    // Conspiracy framing
    'they dont want you to know', 'what they wont tell you',
    'the real truth about', 'hidden truth', 'hidden agenda',
    'they are hiding', 'government is hiding', 'cover up',
    'they dont want us to know', 'suppressed information',
    // Media distrust
    'mainstream media lies', 'mainstream media wont',
    'fake news', 'msm lies', 'media blackout',
    // Medical misinformation
    'big pharma', 'doctors wont tell you', 'proven cure',
    'miracle cure', 'they banned this cure', 'natural cure',
    'vaccines cause', 'vaccine causes', 'dont get vaccinated',
    // Tech misinformation
    '5g causes', '5g is', 'chemtrails', 'flat earth',
    // General conspiracy
    'wake up sheeple', 'do your research', 'sheep',
    'open your eyes', 'red pill', 'truth they hide',
  ],

  self_promotion: [
    // Direct self promotion
    'i made this', 'i built this', 'i created this',
    'my project', 'my app', 'my tool', 'my startup',
    'my product', 'my service', 'my business',
    // Content promotion
    'my youtube', 'my twitch', 'my podcast', 'my blog',
    'my newsletter', 'my discord', 'my subreddit',
    'my new video', 'my new post', 'my new article',
    // Cross promotion
    'cross posting from my', 'originally posted on my',
    'check out my new', 'just launched my', 'just released my',
    'my new startup', 'my new app', 'my side project',
    // Subtle promotion
    'not sure if allowed but', 'hope this is ok to post',
    'shameless plug', 'self promo',
  ],

  rule_violation: [
    // Wrong place
    'not related to', 'off topic', 'wrong subreddit',
    'belongs in', 'should be in', 'post this in',
    'this isnt the place', 'wrong place for this',
    // Rule references
    'against the rules', 'violates rule', 'breaks rule',
    'rule 1', 'rule 2', 'rule 3', 'rule 4', 'rule 5',
    'read the rules', 'check the rules', 'sidebar rules',
    // Quality
    'low effort', 'no effort', 'put no effort',
    'repost', 'already posted', 'posted before',
    'duplicate post', 'reposts are not',
    // Format
    'no source', 'needs source', 'where is the source',
    'unverified', 'no context', 'needs more context',
  ],

  other: [],
};

function scoreSeverity(confidence: number, violationType: ViolationType): Severity {
  // Harassment and ban evasion are always elevated severity
  if (violationType === 'harassment') {
    return confidence >= 25 ? 'high' : 'medium';
  }
  if (violationType === 'ban_evasion') {
    return confidence >= 25 ? 'high' : 'medium';
  }
  if (violationType === 'misinformation') {
    return confidence >= 50 ? 'high' : confidence >= 25 ? 'medium' : 'low';
  }
  // Standard scoring
  if (confidence >= 70) return 'high';
  if (confidence >= 40) return 'medium';
  return 'low';
}

export function classifyContent(
  title: string,
  body: string,
  reportReason: string
): Classification {
  // Combine all text, normalize
  const fullText = `${title} ${body} ${reportReason}`
    .toLowerCase()
    .replace(/[''`]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const scores: Record<ViolationType, { count: number; signals: string[] }> = {
    spam: { count: 0, signals: [] },
    harassment: { count: 0, signals: [] },
    ban_evasion: { count: 0, signals: [] },
    misinformation: { count: 0, signals: [] },
    self_promotion: { count: 0, signals: [] },
    rule_violation: { count: 0, signals: [] },
    other: { count: 0, signals: [] },
  };

  // Score each category
  for (const [type, signals] of Object.entries(SIGNALS) as [ViolationType, string[]][]) {
    for (const signal of signals) {
      if (fullText.includes(signal)) {
        scores[type].count += 1;
        scores[type].signals.push(signal);
      }
    }
  }

  // Find highest scoring type
  let bestType: ViolationType = 'other';
  let bestCount = 0;

  for (const [type, data] of Object.entries(scores) as [ViolationType, { count: number; signals: string[] }][]) {
    if (type === 'other') continue;
    if (data.count > bestCount) {
      bestCount = data.count;
      bestType = type;
    }
  }

  // Convert signal count to confidence 0-100
  // 1 signal = 25%, 2 signals = 50%, 3 signals = 75%, 4+ = 95%
  const confidence = bestCount === 0 ? 0 : Math.min(95, bestCount * 25);
  const severity = bestCount === 0 ? 'low' : scoreSeverity(confidence, bestType);

  return {
    violationType: bestType,
    severity,
    confidence,
    matchedSignals: scores[bestType].signals,
  };
}