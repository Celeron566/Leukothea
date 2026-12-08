import { getPageLanguage } from '../../lib/browser';
import {
	combineStores,
	createObservableStore,
	ObservableStore,
	ReadonlyObservableStore,
	selectStore,
} from '../../lib/store/observableStore';
import { AppConfigType } from '../../types/runtime';

import { PageSummarizerManager } from './PageSummarizer/PageSummarizerManager';
import { QuickGrammarCheckManager } from './QuickGrammarChecker/QuickGrammarCheckManager';
import { QuickInputManager } from './QuickInputTranslator/QuickInputManager';
import { SelectTranslatorController } from './SelectTranslator/SelectTranslatorController';
import { SelectTranslatorManager } from './SelectTranslator/SelectTranslatorManager';

export type PageData = {
	language: string | null;
};

type TranslatorsState = {
	textTranslation: boolean;
};

/**
 * Content-script context for on-page translators.
 * Full-page translation was removed; this hosts only the selection translator
 * and still detects the page language for selection direction fallbacks.
 */
export class PageTranslationContext {
	private readonly $config: ReadonlyObservableStore<AppConfigType>;
	private readonly $pageData: ObservableStore<PageData>;
	private readonly $translatorsState: ObservableStore<TranslatorsState>;

	constructor($config: ReadonlyObservableStore<AppConfigType>) {
		this.$config = $config;

		this.$pageData = createObservableStore<PageData>({
			language: null,
		});

		this.$translatorsState = createObservableStore<TranslatorsState>({
			textTranslation: false,
		});

		selectStore(this.$config, (config) => config.selectTranslator.enabled).watch(
			(textTranslation) => {
				this.$translatorsState.setState((state) => ({
					...state,
					textTranslation,
				}));
			},
		);
	}

	private readonly controllers: {
		selectTranslator: SelectTranslatorController | null;
	} = {
		selectTranslator: null,
	};

	private quickInputManager: QuickInputManager | null = null;
	private quickGrammarCheckManager: QuickGrammarCheckManager | null = null;
	private pageSummarizerManager: PageSummarizerManager | null = null;

	public getTextTranslator() {
		return this.controllers.selectTranslator;
	}

	public getPageSummarizer() {
		return this.pageSummarizerManager;
	}

	public async start() {
		const $masterStore = combineStores({
			config: this.$config,
			translatorsState: this.$translatorsState,
			pageData: this.$pageData,
		});

		const $selectTranslatorState = selectStore(
			$masterStore,
			({ config, translatorsState, pageData }) => ({
				enabled: translatorsState.textTranslation,
				config: config.selectTranslator,
				themeMode: config.themeMode,
				pageData,
			}),
		);

		const selectTranslatorManager = new SelectTranslatorManager(
			$selectTranslatorState,
		);
		selectTranslatorManager.start();

		this.controllers.selectTranslator = new SelectTranslatorController(
			selectTranslatorManager,
		);

		// Quick input popup (Alt+Q): Your language → fixed source language.
		// Second Alt+Q while open swaps direction for that session only.
		const $quickInputState = selectStore(this.$config, (config) => ({
			language: config.language,
			fixedSourceLanguage: config.fixedSourceLanguage,
			themeMode: config.themeMode,
		}));
		this.quickInputManager = new QuickInputManager($quickInputState);
		this.quickInputManager.start();

		// Quick grammar check dialog (Alt+C)
		const $quickGrammarCheckState = selectStore(this.$config, (config) => ({
			themeMode: config.themeMode,
		}));
		this.quickGrammarCheckManager = new QuickGrammarCheckManager(
			$quickGrammarCheckState,
		);
		this.quickGrammarCheckManager.start();

		// Page summarizer modal (triggered via context menu)
		const $pageSummarizerState = selectStore(this.$config, (config) => ({
			themeMode: config.themeMode,
		}));
		this.pageSummarizerManager = new PageSummarizerManager($pageSummarizerState);
		this.pageSummarizerManager.start();

		// Detect page language for selection translator fallbacks
		const $docReadyState = createObservableStore<DocumentReadyState>(
			document.readyState,
		);

		document.addEventListener('readystatechange', () => {
			$docReadyState.setState(document.readyState);
		});

		const $isPageLoaded = selectStore($docReadyState, (readyState) => {
			const getReadyStateIndex = (state: DocumentReadyState) =>
				['loading', 'interactive', 'complete'].indexOf(state);

			return getReadyStateIndex(readyState) >= getReadyStateIndex('interactive');
		});

		const scanPage = async (config: AppConfigType) => {
			const pageLanguage =
				config.fixedSourceLanguage !== null
					? config.fixedSourceLanguage
					: await getPageLanguage(false);
			this.$pageData.setState((state) => ({
				...state,
				language: pageLanguage,
			}));
		};

		$isPageLoaded.watch(() => {
			void scanPage(this.$config.getState());
		});
	}
}
