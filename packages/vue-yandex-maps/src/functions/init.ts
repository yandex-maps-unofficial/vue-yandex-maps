import { watch } from 'vue';
import {
    isYandexMapReadyToInit,
    YandexMapException,
    yandexMapIsLoaded,
    yandexMapLoadError,
    yandexMapLoadStatus,
    yandexMapScript,
    yandexMapSettings,
    yandexMapYmaps3,
} from '../utils/init.ts';
import type { DefProductSettings, YandexMapPluginSettings } from '../utils/init.ts';
import { throwException } from '../utils/system.ts';
import type DefaultUiTheme from '@yandex/ymaps3-default-ui-theme';
import type ContextMenu from '@yandex/ymaps3-context-menu';
import type DrawerControl from '@yandex/ymaps3-drawer-control';
import type Minimap from '@yandex/ymaps3-minimap';
import type * as WorldUtils from '@yandex/ymaps3-world-utils';
import type Resizer from '@yandex/ymaps3-resizer';
import type Signpost from '@yandex/ymaps3-signpost';
import type Spinner from '@yandex/ymaps3-spinner';
import type WebMercator from '@yandex/ymaps3-web-mercator-projection';
import type Cartesian from '@yandex/ymaps3-cartesian-projection';
import type Hint from '@yandex/ymaps3-hint';
import type Clusterer from '@yandex/ymaps3-clusterer';

const allowedOptionsKeys: Record<keyof YandexMapPluginSettings, true> = {
    apikey: true,
    servicesApikeys: true,
    lang: true,
    initializeOn: true,
    importModules: true,
    version: true,
    strictMode: true,
    domain: true,
    mapsRenderWaitDuration: true,
    mapsScriptWaitDuration: true,
    scriptAttributes: true,
    scriptURLParameters: true,
    cdnLibraryLoading: true,
};

export function initYmaps() {
    return new Promise<void>((res, rej) => {
        if (typeof ymaps3 !== 'undefined') {
            if (yandexMapLoadStatus.value !== 'loaded') yandexMapLoadStatus.value = 'loaded';
            return res();
        }
        if (typeof window === 'undefined') return rej(new YandexMapException('You must call initYmaps on Client Side only'));

        if (yandexMapLoadStatus.value === 'loading') {
            const watcher = watch(yandexMapLoadStatus, val => {
                if (!yandexMapIsLoaded.value) return;

                // Stopping watcher
                watcher();

                if (val === 'error') rej(yandexMapLoadError.value);
                if (val === 'loaded') res();
            }, {
                immediate: true,
            });
            return;
        }

        yandexMapLoadStatus.value = 'loading';

        const settings = yandexMapSettings.value;
        if (!settings.apikey) {
            throwException({
                text: 'apikey was not set for Yandex Maps initialization. Ensure you have attached needed plugins or called createYmapsOptions with apikey. If you need delayed init, please use isYandexMapReadyToInit computed as v-if.',
            });
        }

        const script = document.createElement('SCRIPT');
        yandexMapScript.value = script;
        const url = new URL(`${ settings.domain }/${ settings.version }/`);

        for (const key in settings.scriptURLParameters) {
            url.searchParams.set(key, settings.scriptURLParameters[key]);
        }

        url.searchParams.set('lang', settings.lang || 'ru_RU');
        url.searchParams.set('apikey', settings.apikey);

        const scriptAttributes: Record<string, string | false> = {
            async: '',
            defer: '',
            referrerpolicy: 'strict-origin-when-cross-origin',
            type: 'text/javascript',
            id: 'vue-yandex-maps',
            src: url.toString(),
            ...(settings.scriptAttributes || {}),
        };

        for (const key in scriptAttributes) {
            if (scriptAttributes[key] === false) continue;
            script.setAttribute(key, scriptAttributes[key]);
        }

        let timeout: NodeJS.Timeout | undefined;

        const failScriptLoad = (error: NonNullable<typeof yandexMapLoadError.value>) => {
            if (yandexMapScript.value !== script) return;

            clearTimeout(timeout);
            script.onload = null;
            script.onerror = null;
            script.remove();
            yandexMapScript.value = null;
            yandexMapLoadError.value = error;
            yandexMapLoadStatus.value = 'error';
            rej(error);
        };

        const waitDuration = settings.mapsScriptWaitDuration;

        if (waitDuration !== false) {
            timeout = setTimeout(() => {
                failScriptLoad(new YandexMapException('Was not able to wait for script initialization in initYmaps. You can change this behavior by using mapsScriptWaitDuration.'));
            }, typeof waitDuration === 'number' ? waitDuration : 5000);
        }

        script.onload = async () => {
            if (yandexMapScript.value !== script) return;

            clearTimeout(timeout);
            try {
                await yandexMapYmaps3().ready;

                if (settings.servicesApikeys && Object.keys(settings.servicesApikeys).length > 0) {
                    yandexMapYmaps3()
                        .getDefaultConfig()
                        .setApikeys(settings.servicesApikeys);
                }
                if (typeof settings.strictMode === 'boolean') yandexMapYmaps3().strictMode = settings.strictMode;

                if (settings.importModules) {
                    await Promise.all(
                        settings.importModules.map(
                            module => yandexMapYmaps3()
                                .import(module as any),
                        ),
                    );
                }

                if (settings.cdnLibraryLoading?.enabled !== false) {
                    yandexMapYmaps3().import.registerCdn(settings.cdnLibraryLoading?.url || 'https://cdn.jsdelivr.net/npm/{package}', [
                        ...[
                            '@yandex/ymaps3-default-ui-theme@latest',
                            '@yandex/ymaps3-resizer@latest',
                            '@yandex/ymaps3-minimap@latest',
                            '@yandex/ymaps3-context-menu@latest',
                            '@yandex/ymaps3-drawer-control@latest',
                            '@yandex/ymaps3-signpost@latest',
                            '@yandex/ymaps3-spinner@latest',
                            '@yandex/ymaps3-world-utils@latest',
                            '@yandex/ymaps3-web-mercator-projection@latest',
                            '@yandex/ymaps3-cartesian-projection@latest',
                            '@yandex/ymaps3-hint@latest',
                            '@yandex/ymaps3-clusterer@latest',
                        ].filter(x => !(settings.cdnLibraryLoading?.extendLibraries ?? []).some(y => {
                            if (!y.startsWith('@yandex')) return false;
                            return y.split('@')[1] === x.split('@')[1];
                        })),
                        ...settings.cdnLibraryLoading?.extendLibraries ?? [],
                    ]);
                }

                yandexMapLoadStatus.value = 'loaded';
                res();
            }
            catch (e) {
                yandexMapLoadStatus.value = 'error';
                yandexMapLoadError.value = e as Error;
                rej(e);
            }
        };
        script.onerror = failScriptLoad;
        document.head.appendChild(script);
    });
}

export function createYmapsOptions(options: YandexMapPluginSettings, ignoreNoCurrentInstance = false): YandexMapPluginSettings {
    // Only init once
    if (isYandexMapReadyToInit.value) return yandexMapSettings.value;

    // Using DefProductSettings to ensure all non-required fields will always have default value
    const optionsShallowClone: DefProductSettings = {
        lang: 'ru_RU',
        initializeOn: 'onComponentMount',
        importModules: [],
        version: 'v3',
        strictMode: false,
        domain: 'https://api-maps.yandex.ru',
        mapsRenderWaitDuration: true,
        mapsScriptWaitDuration: true,
        servicesApikeys: null,
        scriptAttributes: {},
        scriptURLParameters: {},
        cdnLibraryLoading: {},
        ...options,
    };
    if (!optionsShallowClone.apikey) {
        throwException({
            text: 'You must specify apikey for createYmapsOptions',
        });
    }

    const notAllowedKeys = Object.keys(optionsShallowClone)
        .filter(key => !(key in allowedOptionsKeys));
    if (notAllowedKeys.length && !notAllowedKeys.every(x => x === 'typesInjection')) {
        throwException({
            text: `You have passed unknown keys to createYmapsOptions: ${ notAllowedKeys.join(', ') }. Only ${ Object.keys(allowedOptionsKeys)
                .join(', ') } are allowed.`,
        });
    }

    // Don't modify ref on SSR
    if (typeof window === 'undefined') return optionsShallowClone;

    yandexMapSettings.value = optionsShallowClone;

    return optionsShallowClone;
}

interface CDNModules {
    '@yandex/ymaps3-default-ui-theme': typeof DefaultUiTheme;
    '@yandex/ymaps3-context-menu': typeof ContextMenu;
    '@yandex/ymaps3-drawer-control': typeof DrawerControl;
    '@yandex/ymaps3-spinner': typeof Spinner;
    '@yandex/ymaps3-minimap': typeof Minimap;
    '@yandex/ymaps3-signpost': typeof Signpost;
    '@yandex/ymaps3-resizer': typeof Resizer;
    '@yandex/ymaps3-world-utils': typeof WorldUtils;
    '@yandex/ymaps3-web-mercator-projection': typeof WebMercator;
    '@yandex/ymaps3-cartesian-projection': typeof Cartesian;
    '@yandex/ymaps3-clusterer': typeof Clusterer;
    '@yandex/ymaps3-hint': typeof Hint;
}

export function importYmapsCDNModule<T extends keyof CDNModules>(module: T): Promise<CDNModules[T]> {
    return ymaps3.import(module as any) as any;
}
