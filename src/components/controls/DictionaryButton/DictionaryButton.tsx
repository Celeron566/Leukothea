import { FC } from 'react';
import { Bookmark } from 'lucide-react';

import { getMessage } from '../../../lib/language';
import { ITranslation } from '../../../types/translation/Translation';
import { Button } from '../../ui/Button';

import { useDictionary } from './useDictionary';

export const DictionaryButton: FC<{ translation: ITranslation | null }> = ({
	translation,
}) => {
	const dictionary = useDictionary(translation);

	return (
		<Button
			view="clear"
			size="s"
			iconOnly
			onPress={dictionary.toggle}
			title={getMessage(
				dictionary.has ? 'dictionaryButton_delete' : 'dictionaryButton_add',
			)}
			disabled={translation === null}
		>
			<Bookmark
				className="h-[15px] w-[15px]"
				fill={dictionary.has ? 'currentColor' : 'none'}
			/>
		</Button>
	);
};
