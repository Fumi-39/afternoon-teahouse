// 第二章「河边茶亭」里只在某一天说的话、阿舟在埠头边喊的话。
// 不放进 src/data/lines.ts 的 DAY_LINES：那张表只管第一章的天
import type { CustomerKind } from '../../game/rules/types.ts';
import type { LineSituation } from '../lines.ts';

/**
 * 某一天客人换一套话（键是内部编号 6～9；没写的用 PAVILION_LINES、LINES 里的）。
 * 每句不超过 12 个字，断成两行以后一行不超过 8 个字（原因见 src/data/lines.ts 的 LINES 里第二章那一段）
 */
export const CH2_DAY_LINES: Partial<Record<number, Partial<Record<CustomerKind, Partial<Record<LineSituation, string[]>>>>>> = {
  // 第 1 天：刚开张，船还没来过，不说「看船」
  6: {
    grandma: { enter: ['老茶亭又开啦，蛮好！', '小满，奶奶来坐坐。', '过了桥，进来歇歇脚。'] },
    worker: { enter: ['听说了，茶亭又开张啦！', '小满，我过桥来啦！', '老远就闻到香味啦！', '河边清爽，坐一会儿！'] },
  },
  // 第 4 天：学生妹妹第一次穿新衣服来（开门前的小对话里刚说过新围巾）
  9: {
    student: { enter: ['小满姐姐，看我新围巾！', '一过桥，就看见你啦！', '今天有什么甜点呀？', '小满姐姐，我要吃甜的！'] },
  },
};

/**
 * 阿舟喊的话，每句不超过 7 个字（他站在左上角的纸牌和第一桌的气泡中间，只放得下短短一行），同一种情况的几句轮着用。
 * accept 接下一条船；full 装满了；leave 装满的船走了（红旗船用 leaveGrandpa）；partial 没装满就走了；missed 两条都没接
 */
export const AZHOU_LINES: Record<'accept' | 'full' | 'leave' | 'leaveGrandpa' | 'partial' | 'missed', string[]> = {
  accept: ['好嘞，就接它！', '篮子备好啦！', '这条归咱们！'],
  full: ['齐啦，我拎去！', '篮子满啦！', '装好喽，真快！'],
  leave: ['慢走，下趟见！', '一路顺风！', '划稳些！'],
  leaveGrandpa: ['爷爷，慢点划！', '爷爷，晚上见！'],
  partial: ['有几样算几样！', '下趟装满它！'],
  missed: ['哎，划远啦！', '没事，不着急！', '先顾桌上的！'],
};
