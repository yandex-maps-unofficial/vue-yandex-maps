import type { ArgsType } from '../types';
import { pixelsToWorld as pixelsToWorldImpl, worldToPixels as worldToPixelsImpl } from '@yandex/ymaps3-world-utils';
import type * as WorldUtils from '@yandex/ymaps3-world-utils';
import { WebMercator as WebMercatorClass } from '@yandex/ymaps3-web-mercator-projection';
import { Cartesian as CartesianClass } from '@yandex/ymaps3-cartesian-projection';

/**
 * @deprecated Use import from @yandex/ymaps3-world-utils
 */
export function worldToPixels(...args: ArgsType<typeof WorldUtils.worldToPixels>): ReturnType<typeof WorldUtils.worldToPixels> {
    return worldToPixelsImpl(...args);
}

/**
 * @deprecated Use import from @yandex/ymaps3-world-utils
 */
export function pixelsToWorld(...args: ArgsType<typeof WorldUtils.pixelsToWorld>): ReturnType<typeof WorldUtils.pixelsToWorld> {
    return pixelsToWorldImpl(...args);
}

/**
 * @deprecated Use import from @yandex/ymaps3-web-mercator-projection
 */
export function WebMercator(): typeof WebMercatorClass {
    return WebMercatorClass;
}

/**
 * @deprecated Use import from @yandex/ymaps3-cartesian-projection
 */
export function Cartesian(): typeof CartesianClass {
    return CartesianClass;
}
