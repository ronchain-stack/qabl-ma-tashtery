// Verdict engine: turns Coingecko onchain numbers into one plain-Arabic answer.
// No model calls, no black box: fixed thresholds, each printed next to its reason
// so a user (or a judge) can see exactly why a token got its verdict.

export const THRESHOLDS = {
  liquidity: { bad: 5_000, warn: 20_000 },   // USD in the top pool
  poolAgeHours: { bad: 24, warn: 72 },       // hours since the pool was created
  top10: { bad: 60, warn: 40 },              // % of supply held by the top 10
  top1: { warn: 20 },                        // % of supply held by the top holder
  sellShare: { bad: 0.75, warn: 0.6 },       // share of traded USD that was selling
  minTrades: 20,                             // below this, trades are not a signal
};

const LEVEL = { ok: 'ok', medium: 'medium', high: 'high' };

function money(n) {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  const v = Math.abs(n);
  if (v >= 1e9) return '$' + (n / 1e9).toFixed(1) + ' مليار';
  if (v >= 1e6) return '$' + (n / 1e6).toFixed(1) + ' مليون';
  if (v >= 1e3) return '$' + (n / 1e3).toFixed(1) + ' ألف';
  return '$' + n.toFixed(0);
}

function pct(n) {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  return n.toFixed(1) + '%';
}

function ageText(hours) {
  if (hours === null || hours === undefined) return '—';
  if (hours < 1) return 'أقل من ساعة';
  if (hours < 48) return Math.round(hours) + ' ساعة';
  const days = hours / 24;
  if (days < 60) return Math.round(days) + ' يوم';
  const months = days / 30;
  if (months < 12) return Math.round(months) + ' شهر';
  return (months / 12).toFixed(1).replace(/\.0$/, '') + ' سنة';
}

function liquidityFactor(pool) {
  const liq = pool ? pool.liquidity_usd : null;
  if (liq === null || liq === undefined) {
    return {
      key: 'liquidity', label: 'السيولة', value: 'مش معروفة', level: LEVEL.medium,
      note: 'مفيش بول سائل نقدر نقرا منه السيولة. من غير سيولة معروفة مفيش ضمان إنك تقدر تبيع.',
    };
  }
  const t = THRESHOLDS.liquidity;
  if (liq < t.bad) {
    return {
      key: 'liquidity', label: 'السيولة', value: money(liq), level: LEVEL.high,
      note: 'سيولة ضعيفة جدًا: أي بيعة كبيرة هتقلب السعر، وممكن متلاقيش حد يشتري منك وقت ما تحب تخرج.',
    };
  }
  if (liq < t.warn) {
    return {
      key: 'liquidity', label: 'السيولة', value: money(liq), level: LEVEL.medium,
      note: 'سيولة متوسطة: تقدر تدخل وتخرج بمبالغ صغيرة، لكن مبلغ كبير هيتحرك في السعر.',
    };
  }
  return {
    key: 'liquidity', label: 'السيولة', value: money(liq), level: LEVEL.ok,
    note: 'سيولة كويسة: فيه فلوس كفاية في البول عشان الدخول والخروج من غير ما السعر يتلخبط.',
  };
}

function poolAgeFactor(pool) {
  if (!pool || !pool.created_at) {
    return {
      key: 'pool_age', label: 'عمر البول', value: 'مش معروف', level: LEVEL.medium,
      note: 'مش عارفين البول اتعمل إمتى. البولات الجديدة أكتر حاجة بيتعمل فيها سحب الفلوس (rug).',
    };
  }
  const hours = (Date.now() - new Date(pool.created_at).getTime()) / 36e5;
  const t = THRESHOLDS.poolAgeHours;
  const value = ageText(hours);
  if (hours < t.bad) {
    return {
      key: 'pool_age', label: 'عمر البول', value, level: LEVEL.high,
      note: 'البول عمره أقل من يوم. ده أخطر وقت في أي توكن: صاحبه لسه معاه كل الفلوس وممكن يسحبها في أي لحظة.',
    };
  }
  if (hours < t.warn) {
    return {
      key: 'pool_age', label: 'عمر البول', value, level: LEVEL.medium,
      note: 'البول جديد (أقل من ٣ أيام). التوكنز الجديدة بتتحرك بعنف وممكن تنزل نص قيمتها في ساعة.',
    };
  }
  return {
    key: 'pool_age', label: 'عمر البول', value, level: LEVEL.ok,
    note: 'البول مش جديد، عدّى عليه وقت كفاية إن الناس تشتري وتبيع فيه.',
  };
}

function holdersFactor(token, pool) {
  const top10 = token.top10_pct;
  const top1 = token.top1_pct;
  const count = token.holders_count;
  if (top10 === null || top10 === undefined) {
    return {
      key: 'holders', label: 'تركّز الحيتان', value: 'مش معروف', level: LEVEL.medium,
      note: 'مفيش بيانات توزيع للمحافظ. مش عارفين كام من التوكن مع كام محفظة.',
    };
  }
  const t = THRESHOLDS.top10;
  const value = 'أكبر 10 محافظ: ' + pct(top10);
  let level = LEVEL.ok;
  let note = 'التوزيع معقول: مفيش محفظة واحدة ماسكة نص التوكن.';
  // On a token with thousands of holders and real liquidity, the "top holders"
  // list is mostly pools, exchanges and treasuries, not whales. Concentration
  // alone should not condemn a token like that.
  const liquidity = pool && pool.liquidity_usd;
  const broadlyHeld = count !== null && count !== undefined && count >= 5000 &&
    liquidity !== null && liquidity !== undefined && liquidity >= 250000;
  if (top10 >= t.bad) {
    if (broadlyHeld) {
      level = LEVEL.medium;
      note = 'تركّز ظاهري عالي: أكبر 10 محافظ معاهم ' + pct(top10) + ' من العرض، لكن على توكن متوزع على ' +
        count.toLocaleString('en-US') + ' محفظة النسبة دي بتشمل بولات ومنصات تداول مش محافظ أفراد. مش علامة خطر لوحدها.';
    } else {
      level = LEVEL.high;
      note = 'تركّز عالي جدًا: أكبر 10 محافظ معاهم ' + pct(top10) + ' من العرض. لو واحد منهم باع، السعر بينهار.';
    }
  } else if (top10 >= t.warn) {
    level = LEVEL.medium;
    note = 'تركّز فوق المتوسط: أكبر ١٠ محافظ معاهم ' + pct(top10) + ' من العرض، فقرار واحد منهم بيحرك السعر.';
  }
  if (top1 !== null && top1 !== undefined && top1 >= THRESHOLDS.top1.warn) {
    if (level === LEVEL.ok) level = LEVEL.medium;
    note += ' وأكبر محفظة لوحدها معاها ' + pct(top1) + '.';
  }
  if (count !== null && count !== undefined) {
    note += ' عدد المحافظ: ' + count.toLocaleString('en-US') + '.';
  }
  return { key: 'holders', label: 'تركّز الحيتان', value, level, note };
}

function authorityFactor(token) {
  const mint = (token.mint_authority || '').toLowerCase();
  const freeze = (token.freeze_authority || '').toLowerCase();
  const mintOpen = mint === 'yes';
  const freezeOpen = freeze === 'yes';
  const parts = [];
  if (mint) parts.push('السك: ' + (mintOpen ? 'مفتوح' : 'مقفول'));
  if (freeze) parts.push('التجميد: ' + (freezeOpen ? 'مفتوح' : 'مقفول'));
  const value = parts.length ? parts.join(' · ') : 'مش معروف';

  if (mintOpen || freezeOpen) {
    const notes = [];
    if (mintOpen) notes.push('صلاحية السك (mint) لسه مفتوحة: صاحب المشروع يقدر يطبع توكنز جديدة في أي وقت، وده بيقلل قيمة اللي في إيدك.');
    if (freezeOpen) notes.push('صلاحية التجميد (freeze) لسه مفتوحة: يقدر يجمّد محفظتك، ومتقدرش تبيع.');
    return { key: 'authority', label: 'صلاحيات التحكم', value, level: LEVEL.high, note: notes.join(' ') };
  }
  if (mint === 'no' && freeze === 'no') {
    return {
      key: 'authority', label: 'صلاحيات التحكم', value, level: LEVEL.ok,
      note: 'السك والتجميد مقفولين: محدش يقدر يطبع توكنز جديدة ولا يجمّد محفظتك.',
    };
  }
  return {
    key: 'authority', label: 'صلاحيات التحكم', value, level: LEVEL.medium,
    note: 'مش عارفين حالة صلاحيات السك والتجميد. من غير ما نتأكد إنهم مقفولين، فيه احتمال يطبعوا توكنز أو يجمّدوا محفظتك.',
  };
}

function sellPressureFactor(trades) {
  if (!trades || trades.count < THRESHOLDS.minTrades) {
    return {
      key: 'sell_pressure', label: 'ضغط البيع', value: 'مفيش صفقات كفاية', level: LEVEL.medium,
      note: 'عدد الصفقات قليل، فمش ممكن نحكم إذا الناس بتشتري ولا بتبيع. الهدوء ده مش دليل إن التوكن كويس.',
    };
  }
  const totalUsd = trades.buy_volume + trades.sell_volume;
  if (totalUsd <= 0) {
    return {
      key: 'sell_pressure', label: 'ضغط البيع', value: 'مفيش فوليوم', level: LEVEL.medium,
      note: 'فيه صفقات بس من غير قيمة تتحسب. السوق واقف تقريبًا.',
    };
  }
  const share = trades.sell_volume / totalUsd;
  const value = 'البيع ' + Math.round(share * 100) + '% من الفوليوم';
  const detail = ' (آخر ' + trades.count + ' صفقة: ' + trades.buys + ' شراء / ' + trades.sells + ' بيع)';
  const t = THRESHOLDS.sellShare;
  if (share >= t.bad) {
    return {
      key: 'sell_pressure', label: 'ضغط البيع', value, level: LEVEL.high,
      note: 'الناس بتبيع أكتر بكتير من اللي بيشتري' + detail + '. ده معناه إن اللي دخل قبلك بيخرج، والسعر غالبًا في نزول.',
    };
  }
  if (share >= t.warn) {
    return {
      key: 'sell_pressure', label: 'ضغط البيع', value, level: LEVEL.medium,
      note: 'البيع أعلى من الشراء' + detail + '. مش انهيار، بس الميل في اتجاه الخروج.',
    };
  }
  return {
    key: 'sell_pressure', label: 'ضغط البيع', value, level: LEVEL.ok,
    note: 'الشراء متوازن أو أعلى من البيع' + detail + '.',
  };
}

function noPoolResult(token) {
  return {
    level: LEVEL.high,
    title: 'مفيش بول — متشتريش',
    summary: 'التوكن ده مش متداول على أي بول على Solana، يعني مفيش سوق تقدر تبيع فيه. حتى لو حد باعه لك، ممكن متلاقيش حد يشتريه منك.',
    factors: [{
      key: 'pool', label: 'البول', value: 'مفيش بول', level: LEVEL.high,
      note: 'Coingecko مش لاقي أي بول سيولة للتوكن ده على Solana.',
    }],
  };
}

export function judge(data) {
  if (!data.pool) return noPoolResult(data.token || {});

  const factors = [
    liquidityFactor(data.pool),
    poolAgeFactor(data.pool),
    holdersFactor(data.token || {}, data.pool),
    authorityFactor(data.token || {}),
    sellPressureFactor(data.trades),
  ];

  const bad = factors.filter((f) => f.level === LEVEL.high).length;
  const warn = factors.filter((f) => f.level === LEVEL.medium).length;

  let level = LEVEL.ok;
  let title = 'مقبول — مفيش علامات خطر واضحة';
  let summary = 'الأرقام اللي شفناها مفيش فيها حاجة خطيرة. ده مش ضمان: السعر بيتحرك في ثواني، ومفيش حاجة اسمها توكن آمن.';
  if (bad >= 1) {
    level = LEVEL.high;
    title = 'خطر عالي — أحسن تبلّع';
    summary = bad === 1
      ? 'فيه سبب خطير واحد على الأقل تحت. التوكنز اللي فيها سبب زي ده بتخسر قيمتها بسرعة، واللي بيشتري فيها غالبًا بيبقى آخر واحد بيعرف.'
      : 'فيه ' + bad + ' أسباب خطيرة تحت. ده مش توكن بيتشترى، ده توكن بيتجنب.';
  } else if (warn >= 1) {
    level = LEVEL.medium;
    title = 'خطر متوسط — خد بالك';
    summary = 'مفيش حاجة كارثية، بس فيه ' + warn + ' نقط تحت محتاجة تفكر فيها قبل ما تحط فلوس. لو داخل، ادخل بمبلغ صغير تقدر تخسره.';
  }

  return {
    level, title, summary, factors,
    counts: { bad, warn },
    disclaimer: 'ده مش نصيحة مالية. الأرقام من Coingecko API وبتتغير كل ثانية.',
  };
}

export const LEVELS = LEVEL;
