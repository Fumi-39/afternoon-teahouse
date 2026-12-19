// 营业时客人头上的气泡里说的话、开门前的小对话、教学和提示的文字。
// 奶奶的台词来自 docs/dialogue/grandma.md（Fumi 2026-12-05 看过）；
// 上班小哥的台词由 Gemini 起草（卡 G10），小克改过（AGENT_LOG.md）。
// 规矩：气泡里每句不超过 12 个字（标点也算）；同一种情况随机挑一句，连着两次不重复。
import type { CustomerKind } from '../game/rules/types.ts';

export type LineSituation = 'enter' | 'impatient' | 'happy' | 'bye' | 'angry';

export const LINES: Record<CustomerKind, Record<LineSituation, string[]>> = {
  grandma: {
    enter: ['小满，奶奶来坐坐。', '店里真亮堂，蛮好蛮好。', '逛完老街，进来歇歇脚。', '老远就闻着茶香过来啦。'],
    impatient: ['小满呀，还要等一会儿吗？', '回头还要买菜，快好了吧？', '奶奶伸长脖子等着呢。'],
    happy: ['蛮好蛮好，热乎又顺口。', '真香呀，还是这个老味道！', '手艺真好，不输你外婆！', '谢谢囡囡，真舒坦。'],
    bye: ['蛮好蛮好，下回再来坐。', '吃好喝好，替我问外婆好！', '歇好了，记得按时吃饭呀。'],
    angry: ['看你正忙，奶奶下回再来。', '家里快开饭了，改天再喝。', '没关系，奶奶明天再过来。'],
  },
  worker: {
    enter: ['早呀小满，我来报到啦！', '门外就闻到茶香啦！', '离上班还早，进来坐一下。', '老板把店打理得真清爽！', '顺路拐进来，讨杯茶喝！'],
    impatient: ['再不走，怕是要迟到啦。', '小满，我的茶快好了吧？', '一会儿要开会，有点赶呀。', '哎呀，看表都快到点啦！'],
    happy: ['哇，一端上来就香得很！', '小满泡茶就是有一手！', '来得正好，谢谢老板啦！', '这茶汤看着就透亮！', '喝上这口，上班都有劲！'],
    bye: ['钱放桌上了，不用找啦！', '多付了点，给小满捧个场！', '喝得真舒坦，上班去啦！', '老板再见，明天还来喝！', '回头把同事也带来尝尝！'],
    angry: ['要迟到了，我只能先走啦。', '可惜没喝上，明天早点来！', '小满，我得赶紧去上班了。', '快开会了，改天再来喝！', '今天太赶了，周末再来坐！'],
  },
};

const lastPicked = new Map<string, number>();

/** 随机挑一句，和这种情况上一次挑的不一样 */
export function pickLine(kind: CustomerKind, situation: LineSituation): string {
  const list = LINES[kind][situation];
  const key = `${kind}:${situation}`;
  const last = lastPicked.get(key) ?? -1;
  let i = Math.floor(Math.random() * list.length);
  if (list.length > 1 && i === last) i = (i + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length;
  lastPicked.set(key, i);
  return list[i];
}

/** 开门前的小对话（第 1 天：开张第一天；第 2 天：蒸笼冒热气；第 3 天：桂花蜜飘香）。每句不超过 24 个字 */
export interface StoryLine {
  who: '奶奶' | '小满';
  text: string;
}

export const STORY: Record<number, StoryLine[]> = {
  1: [
    { who: '奶奶', text: '清风茶馆又开张啦，蛮好蛮好，我头一个来！' },
    { who: '小满', text: '奶奶快请坐！刚接手茶馆，我还有点紧张呢。' },
    { who: '奶奶', text: '囡囡别紧张，老街坊都惦记着这口热茶呀。' },
    { who: '小满', text: '听您这么说我踏实多了，我这就给您泡茶去！' },
  ],
  2: [
    { who: '奶奶', text: '小满呀，今天灶上热气腾腾的，在忙什么好吃的？' },
    { who: '小满', text: '外婆教我包的小笼包！今天开始茶和点心一起卖。' },
    { who: '奶奶', text: '皮薄汤多，要趁热吃。先给奶奶留一笼呀！' },
    { who: '小满', text: '好嘞！早上客人多，大家稍等一会儿就好。' },
  ],
  // 第 3 天「桂花蜜飘香」：桂花糕有原味、淋蜜两种，小对话里先说清楚
  3: [
    { who: '奶奶', text: '哟，好香的桂花味！小满今天又做了什么新点心？' },
    { who: '小满', text: '桂花糕！外婆做的桂花蜜，淋上去更香甜。' },
    { who: '奶奶', text: '我要淋蜜的！有人爱原味，你可别弄混了。' },
    { who: '小满', text: '记住啦：原味的直接端，淋蜜的先点糕再点蜜罐！' },
  ],
};

/** 第 1 天的教学，一步一句（提示条里的句子不超过 21 个字：妈妈的手机上一行放得下，不会断在词中间） */
export const TUTORIAL = {
  canister: '奶奶要一杯绿茶。先点一下绿茶罐，放茶叶。',
  kettle: '再点一下水壶，冲上热水。',
  brewing: '茶要泡一会儿，小圆圈转满一圈就泡好了。',
  place: '茶泡好了！点一下这杯茶，放到出餐台上。',
  pick: '点一下出餐台上的这杯茶，把它拿起来。',
  give: '再点一下奶奶，把茶端过去。',
  tips: '奶奶付了茶钱，还给了小费！\n头上的小茶杯越多，小费越多。',
  bucket: '出餐台上泡错了的茶，点一下它，\n再点小木桶就能倒掉，不扣钱。',
  pause: '累了就点右上角的「暂停」，\n那里也能开关「轻松模式」。',
};

/** 第一次碰到某件事时的提示（每个只提示一次；也不超过 21 个字） */
export const HINTS = {
  red: '红茶在中间这个罐子里。',
  chrysanthemum: '菊花茶在右边这个罐子里。',
  // 茶盘满了：按茶盘当时的样子挑一句（有泡好的 → 放过去；有只放了茶叶的 → 先冲水；都在泡 → 等一下）
  brewFull: '茶盘满了：点一下泡好的茶，放到出餐台上。',
  brewFullLeaves: '茶盘满了：先点水壶冲水，泡好再放到出餐台。',
  brewFullWait: '茶盘满了：等茶泡好，点它放到出餐台上。',
  kettleIdle: '先点茶罐放茶叶，再点水壶。',
  counterFull: '出餐台满了，先拿在手上，可以直接端给客人。',
  notWanted: '这位客人点的不是这个，看看气泡里的图。',
  pickFirst: '先点一下做好的茶，再点客人。',
  bucketFirst: '先点一下要倒掉的茶，再点小木桶。',
  notReady: '这杯还在泡，等它泡好。',
  combo: '接连上齐、谁的茶杯都没掉，就有连击奖励！',
  // 第 2 天起：蒸笼和门口排队
  steamFirst: '点心要蒸：点一下蒸笼，放上一笼开始蒸。',
  steamReady: '蒸好了！点一下蒸笼，放到出餐台上。',
  steamBusy: '还在蒸呢，小圆圈转满一圈就好了。',
  queue: '座位满了，客人先在门口等，有空位就进来。',
  queueWait: '门口的客人还没坐下，坐下点了单再端过去。',
  // 第 2 天起：做好的东西放久了会凉（docs/rules.md 3.8）
  coolIntro: '做好的要趁热端：放久了会凉，客人就不要了。',
  cooled: '凉了就不能端给客人：点它，再点小木桶倒掉。',
  coldServe: '凉了，客人不要：倒进小木桶，再做一份。',
  // 凉了的那一样已经拿在手上（再点它就放下了，所以只说点小木桶）
  cooledHeld: '凉了就不能端给客人：点小木桶倒掉。',
  // 茶盘满了、泡好的都凉了（点它是拿起来，倒掉才空得出位子；小提醒，不记存档）
  brewFullCold: '茶盘满了：凉了的茶点它，再点小木桶倒掉。',
  brewFullColdHeld: '茶盘满了：手上的凉茶，点小木桶倒掉。',
  // 第 3 天起的蜜罐（docs/rules.md 3.7）
  honey: '要淋蜜的：点一下桂花糕，再点蜜罐淋上。',
  // 同一句，桂花糕已经拿在手上的时候（再点它就放下了）
  honeyHeld: '要淋蜜的：手上的桂花糕，点蜜罐淋上。',
  honeyFirst: '先点出餐台上的桂花糕，再点蜜罐。',
  honeyOnCounter: '桂花糕先放到出餐台上，才能淋蜜。',
  honeyCakeOnly: '只有桂花糕能淋蜜。',
  honeyAgain: '这块已经淋过蜜了，可以端过去。',
  honeyCold: '凉了，淋蜜也没用：点小木桶倒掉。',
  needHoney: '这位要淋蜜的：先点蜜罐淋上，再端过去。',
  needPlain: '这位要原味的，不用淋蜜。',
};
