// 第二章的地图是一张没画完的写生：底是线稿（map2_line），过一天，那一处就上一块颜色（map2 里照 map2_zone_N 抠出来的一块）。
import type Phaser from 'phaser';
import type { MapLayout } from './mapLayout';

/**
 * 线稿上盖好已经过了的几块，返回拼好的贴图名；和上次一样就不重拼。图没进来返回 'front'（茶馆门脸，一定在）。
 * cleared 是内部编号。空壳：直接给上满颜色的那张
 */
export function riverMap(scene: Phaser.Scene, _cleared: readonly number[]): string {
  return scene.textures.exists('map2') ? 'map2' : 'front';
}

/** 刚过的那几天，颜色从印章的小尖那里晕开；晕完叫 done（这时才拼进底图）。空壳：不晕，马上叫 done */
export function bloom(_scene: Phaser.Scene, _ML: MapLayout, _days: readonly number[], done: () => void): void {
  done();
}
