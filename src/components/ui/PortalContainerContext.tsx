import { createContext, CSSProperties, FC, ReactNode, useContext, useState } from 'react';

import { cn } from '../../lib/cn';
import { ThemeMode } from '../../lib/theme/themeMode';
import { useAppTheme } from '../../lib/theme/useAppTheme';

const PortalContainerContext = createContext<HTMLElement | null>(null);

export const usePortalContainer = () => useContext(PortalContainerContext);

export interface ThemeScopeProps {
	themeMode?: ThemeMode;
	className?: string;
	style?: CSSProperties;
	children: ReactNode;
}

/**
 * Provides an isolated light/dark Tailwind v4 variable scope AND a local portal mount
 * node inside Shadow DOM overlays so Radix Select / Dialog portals stay within the
 * closed shadow root and keep scoped CSS rules.
 */
export const ThemeScope: FC<ThemeScopeProps> = ({
	themeMode = 'auto',
	className,
	style,
	children,
}) => {
	const resolvedTheme = useAppTheme(themeMode, { applyToDocument: false });
	const [portalEl, setPortalEl] = useState<HTMLDivElement | null>(null);

	return (
		<div
			data-theme={resolvedTheme}
			style={{ colorScheme: resolvedTheme, ...style }}
			className={cn(
				resolvedTheme === 'dark' && 'dark',
				'font-sans text-[14px] leading-[20px] text-[var(--fg)] antialiased',
				className,
			)}
		>
			<PortalContainerContext.Provider value={portalEl}>
				{children}
				<div ref={setPortalEl} />
			</PortalContainerContext.Provider>
		</div>
	);
};
