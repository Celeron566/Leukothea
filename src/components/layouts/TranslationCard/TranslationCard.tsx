import { FC, ReactNode } from 'react';
import { Volume2 } from 'lucide-react';

import { isMobileBrowser } from '../../../lib/browser';
import { cn } from '../../../lib/cn';
import { getLanguageNameByCode } from '../../../lib/language';
import { SimpleMarkdown } from '../../../lib/simpleMarkdown/SimpleMarkdown';
import { ITranslation } from '../../../types/translation/Translation';
import { Button } from '../../ui/Button';

export type TranslationCardProps = {
	translation: ITranslation;
	timestamp?: number;
	searchQuery?: string;
	onPressTTS: (target: 'original' | 'translation') => void;
	controlPanelSlot?: ReactNode | ReactNode[];
	headStartSlot?: ReactNode | ReactNode[];
};

const renderHighlightedText = (text: string, query?: string): ReactNode => {
	const trimmedQuery = query?.trim();
	if (!trimmedQuery) {
		return text;
	}

	const lowerText = text.toLowerCase();
	const lowerQuery = trimmedQuery.toLowerCase();
	const queryLen = lowerQuery.length;

	let lastIndex = 0;
	let matchIndex = lowerText.indexOf(lowerQuery, lastIndex);

	if (matchIndex === -1) {
		return text;
	}

	const parts: ReactNode[] = [];
	while (matchIndex !== -1) {
		if (matchIndex > lastIndex) {
			parts.push(text.slice(lastIndex, matchIndex));
		}
		parts.push(
			<mark
				key={lastIndex}
				className="rounded-[3px] bg-amber-300/60 px-[2px] text-inherit dark:bg-amber-400/30"
			>
				{text.slice(matchIndex, matchIndex + queryLen)}
			</mark>,
		);
		lastIndex = matchIndex + queryLen;
		matchIndex = lowerText.indexOf(lowerQuery, lastIndex);
	}

	if (lastIndex < text.length) {
		parts.push(text.slice(lastIndex));
	}

	return <>{parts}</>;
};

/**
 * Represent translation data
 */
export const TranslationCard: FC<TranslationCardProps> = ({
	translation,
	timestamp,
	searchQuery,
	onPressTTS,
	controlPanelSlot,
	headStartSlot,
}) => {
	const isMobile = isMobileBrowser();

	return (
		<div className="rounded-[10px] border border-[var(--border)] bg-[var(--surface-elevated)] p-[12px]">
			<div className="mb-[10px] flex items-center justify-between gap-[8px]">
				<div className="flex items-center gap-[8px]">
					{headStartSlot}
					{timestamp && (
						<span className="text-[12px] text-[var(--fg-muted)]">
							{new Date(timestamp).toLocaleDateString()}
						</span>
					)}
				</div>
				<div className="flex items-center gap-[4px]">{controlPanelSlot}</div>
			</div>

			<div
				className={cn(
					'grid gap-[10px]',
					isMobile ? 'grid-cols-1' : 'grid-cols-2',
				)}
			>
				<div className="flex flex-col gap-[6px] rounded-[8px] bg-[var(--surface-subtle)] p-[10px]">
					<div className="flex items-center gap-[6px]">
						<Button
							onPress={() => {
								onPressTTS('original');
							}}
							view="clear"
							size="s"
							iconOnly
						>
							<Volume2 className="h-[15px] w-[15px]" />
						</Button>

						<span className="text-[12px] font-medium text-[var(--fg-muted)]">
							{getLanguageNameByCode(translation.from)}
						</span>
					</div>
					<div className="TranslationCard-Text min-w-0 whitespace-pre-wrap break-words text-[13px] leading-[19px] text-[var(--fg)]">
						{renderHighlightedText(translation.originalText, searchQuery)}
					</div>
				</div>

				<div className="flex flex-col gap-[6px] rounded-[8px] bg-[var(--surface-subtle)] p-[10px]">
					<div className="flex items-center gap-[6px]">
						<Button
							onPress={() => {
								onPressTTS('translation');
							}}
							view="clear"
							size="s"
							iconOnly
						>
							<Volume2 className="h-[15px] w-[15px]" />
						</Button>

						<span className="text-[12px] font-medium text-[var(--fg-muted)]">
							{getLanguageNameByCode(translation.to)}
						</span>
					</div>
					<div className="TranslationCard-Text min-w-0 break-words text-[13px] leading-[19px] text-[var(--fg)]">
						<SimpleMarkdown text={translation.translatedText} />
					</div>
				</div>
			</div>
		</div>
	);
};
