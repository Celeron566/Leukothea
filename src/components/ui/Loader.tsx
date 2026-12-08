import { FC } from 'react';

import { cn } from '../../lib/cn';

// Raw SVG string: SVGR/SVGO strips nested animation styles/frames for this asset.
import nyancatSvg from './assets/nyancat.svg?raw';

export const Loader: FC<{ className?: string }> = ({ className }) => {
	return (
		<div
			className={cn('Loader', className)}
			dangerouslySetInnerHTML={{ __html: nyancatSvg }}
		/>
	);
};
