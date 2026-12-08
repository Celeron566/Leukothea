import { FC, useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';

import { cn } from '../../../lib/cn';
import { getLanguageNameByCode, getMessage } from '../../../lib/language';
import { formatLanguageLabel } from '../../../lib/languageFlag';
import { addRecentUsedLanguage, getRecentUsedLanguages } from '../../../messaging/client';
import { Button } from '../../ui/Button';
import { Select } from '../../ui/Select';

export interface LanguagePanelProps {
	languages: string[];
	from?: string;
	to?: string;
	auto?: boolean;
	setFrom?: (value?: string) => void;
	setTo?: (value?: string) => void;
	swapHandler?: (languages: { from: string; to: string }) => void;
	disableSwap?: boolean;
	preventFocusOnPress?: boolean;
	mobile?: boolean;
	/** Prefix language names with representative flag emojis */
	showFlags?: boolean;
	/** Denser layout for compact surfaces (e.g. selection popup) */
	view?: 'wide' | 'compact';
}

export const LanguagePanel: FC<LanguagePanelProps> = ({
	auto,
	languages,
	from,
	to,
	setFrom,
	setTo,
	swapHandler,
	disableSwap,
	preventFocusOnPress,
	mobile,
	showFlags = false,
	view,
}) => {
	const fromValue = from !== undefined ? from : auto ? 'auto' : languages[0];
	const toValue = to !== undefined ? to : languages[0];

	const panelView = view ?? (mobile ? 'wide' : undefined);

	const swapLanguages = () => {
		if (fromValue === 'auto') return;

		if (swapHandler !== undefined) {
			swapHandler({ from: toValue, to: fromValue });
			return;
		}

		if (setFrom !== undefined && setTo !== undefined) {
			setFrom(toValue);
			setTo(fromValue);
		}
	};

	const [recentLanguages, setRecentLanguages] = useState<string[]>([]);
	useEffect(() => {
		getRecentUsedLanguages().then(setRecentLanguages);
	}, []);

	const upLanguage = useCallback(
		(lang: string) =>
			addRecentUsedLanguage(lang).then(() => {
				getRecentUsedLanguages().then(setRecentLanguages);
			}),
		[],
	);

	const formatLabel = useCallback(
		(langCode: string) => {
			const name = getLanguageNameByCode(langCode);
			return showFlags ? formatLanguageLabel(langCode, name) : name;
		},
		[showFlags],
	);

	const options = useMemo(
		() =>
			languages
				.map((value) => ({
					id: value,
					content: formatLabel(value),
				}))
				.sort((language1, language2) => {
					const lang1UsageRate = recentLanguages.indexOf(language1.id);
					const lang2UsageRate = recentLanguages.indexOf(language2.id);

					if (lang1UsageRate !== -1 || lang2UsageRate !== -1) {
						if (lang1UsageRate === -1) return 1;
						if (lang2UsageRate === -1) return -1;

						return lang1UsageRate > lang2UsageRate ? -1 : 1;
					}

					const name1 = getLanguageNameByCode(language1.id);
					const name2 = getLanguageNameByCode(language2.id);
					return name1 > name2 ? 1 : name1 < name2 ? -1 : 0;
				}),
		[formatLabel, languages, recentLanguages],
	);

	const optionsFrom = useMemo(
		() =>
			auto ? [{ id: 'auto', content: formatLabel('auto') }, ...options] : options,
		[auto, formatLabel, options],
	);

	const handleFromChange = useCallback(
		(value: string) => {
			if (setFrom === undefined) return;
			setFrom(value);
			void upLanguage(value);
		},
		[setFrom, upLanguage],
	);

	const handleToChange = useCallback(
		(value: string) => {
			if (setTo === undefined) return;
			setTo(value);
			void upLanguage(value);
		},
		[setTo, upLanguage],
	);

	const isCompact = panelView === 'compact';
	const isWide = panelView === 'wide';

	return (
		<div
			className={cn(
				'inline-flex items-center gap-[6px]',
				isWide && 'w-full justify-between',
			)}
		>
			<Select
				options={optionsFrom}
				value={fromValue}
				onValueChange={handleFromChange}
				size={isCompact ? 's' : 'm'}
				className={cn(
					isCompact ? 'max-w-[140px]' : 'max-w-[180px]',
					isWide && 'flex-1',
				)}
			/>
			<Button
				view="clear"
				onPress={swapLanguages}
				disabled={fromValue === 'auto' || fromValue === toValue || disableSwap}
				title={getMessage('lang_swap')}
				iconOnly
				preventFocusOnPress={preventFocusOnPress}
				size={mobile ? 'l' : isCompact ? 's' : 'm'}
			>
				<ArrowLeftRight className="h-[15px] w-[15px]" />
			</Button>
			<Select
				options={options}
				value={toValue}
				onValueChange={handleToChange}
				size={isCompact ? 's' : 'm'}
				className={cn(
					isCompact ? 'max-w-[140px]' : 'max-w-[180px]',
					isWide && 'flex-1',
				)}
			/>
		</div>
	);
};
