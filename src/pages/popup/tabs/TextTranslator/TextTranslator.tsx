import { FC, ReactElement } from 'react';
import { BookOpen, History, Settings } from 'lucide-react';

import { cn } from '../../../../lib/cn';
import { getMessage } from '../../../../lib/language';

export interface TextTranslatorProps {
	isMobile?: boolean;
}

type HubLink = {
	id: string;
	url: string;
	title: string;
	description: string;
	icon: ReactElement;
};

/**
 * Popup hub: entrance to settings, history, and dictionary.
 */
export const TextTranslator: FC<TextTranslatorProps> = ({ isMobile }) => {
	const links: HubLink[] = [
		{
			id: 'settings',
			url: '/options.html',
			title: getMessage('settings_pageTitle'),
			description: getMessage('popup_hub_settings_description'),
			icon: <Settings className="h-[18px] w-[18px]" />,
		},
		{
			id: 'history',
			url: '/history.html',
			title: getMessage('history_pageTitle'),
			description: getMessage('popup_hub_history_description'),
			icon: <History className="h-[18px] w-[18px]" />,
		},
		{
			id: 'dictionary',
			url: '/dictionary.html',
			title: getMessage('dictionary_pageTitle'),
			description: getMessage('popup_hub_dictionary_description'),
			icon: <BookOpen className="h-[18px] w-[18px]" />,
		},
	];

	return (
		<div className={cn('flex flex-col gap-[10px]', isMobile && 'p-[4px]')}>
			<p className="m-0 text-[12px] leading-[17px] text-[var(--fg-muted)]">
				{getMessage('popup_hub_subtitle')}
			</p>
			<nav
				className="flex flex-col gap-[8px]"
				aria-label={getMessage('popup_tab_translateText')}
			>
				{links.map(({ id, url, title, description, icon }) => (
					<a
						key={id}
						href={url}
						target="_blank"
						rel="noopener noreferrer"
						className="group flex items-center gap-[12px] rounded-[10px] border border-[var(--border)] bg-[var(--surface-elevated)] px-[12px] py-[10px] text-inherit no-underline transition-colors hover:border-[var(--accent)]/50 hover:bg-[var(--surface)]"
					>
						<span
							className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[8px] bg-[var(--selection-bg)] text-[var(--accent)]"
							aria-hidden
						>
							{icon}
						</span>
						<span className="flex min-w-0 flex-1 flex-col gap-[2px]">
							<span className="text-[13px] leading-[18px] font-semibold text-[var(--fg)]">
								{title}
							</span>
							<span className="text-[12px] leading-[16px] text-[var(--fg-muted)]">
								{description}
							</span>
						</span>
					</a>
				))}
			</nav>
		</div>
	);
};
