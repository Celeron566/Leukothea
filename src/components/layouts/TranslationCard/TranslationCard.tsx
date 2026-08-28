import React, { FC, ReactNode } from 'react';
import { cn } from '@bem-react/classname';

import { isMobileBrowser } from '../../../lib/browser';
import { getLanguageNameByCode } from '../../../lib/language';
import { SimpleMarkdown } from '../../../lib/simpleMarkdown/SimpleMarkdown';
import { ITranslation } from '../../../types/translation/Translation';
import { Button } from '../../primitives/Button/Button.bundle/desktop';
import { Icon } from '../../primitives/Icon/Icon.bundle/desktop';

import './TranslationCard.css';

export const cnTranslationCard = cn('TranslationCard');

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
			<mark key={lastIndex} className={cnTranslationCard('Highlight')}>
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
	// TODO: make option to choose translation layout direction
	const layout = isMobileBrowser() ? 'vertical' : 'horizontal';

	return (
		<div className={cnTranslationCard({ layout })}>
			<div className={cnTranslationCard('Head')}>
				<div className={cnTranslationCard('Meta')}>
					{headStartSlot}
					{timestamp && (
						<span className={cnTranslationCard('Date')}>
							{new Date(timestamp).toLocaleDateString()}
						</span>
					)}
				</div>
				<div className={cnTranslationCard('Control')}>{controlPanelSlot}</div>
			</div>
			<div className={cnTranslationCard('Content')}>
				<div className={cnTranslationCard('TextContainer')}>
					<div className={cnTranslationCard('TextAction')}>
						<Button
							onPress={() => {
								onPressTTS('original');
							}}
							view="clear"
							size="s"
						>
							<Icon glyph="volume-up" scalable={false} />
						</Button>

						<span className={cnTranslationCard('Lang')}>
							{getLanguageNameByCode(translation.from)}
						</span>
					</div>
					<div className={cnTranslationCard('Text')}>
						{renderHighlightedText(translation.originalText, searchQuery)}
					</div>
				</div>
				<div className={cnTranslationCard('TextContainer')}>
					<div className={cnTranslationCard('TextAction')}>
						<Button
							onPress={() => {
								onPressTTS('translation');
							}}
							view="clear"
							size="s"
						>
							<Icon glyph="volume-up" scalable={false} />
						</Button>

						<span className={cnTranslationCard('Lang')}>
							{getLanguageNameByCode(translation.to)}
						</span>
					</div>
					<div className={cnTranslationCard('Text', { markdown: true })}>
						<SimpleMarkdown text={translation.translatedText} />
					</div>
				</div>
			</div>
		</div>
	);
};
