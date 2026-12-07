const addRandomDelaysForMethods = (object, methods) => {
	function getRandomInt(max = 1) {
		return Math.floor(Math.random() * max);
	}

	return new Proxy(object, {
		get(target, prop) {
			const member = target[prop];
			if (typeof member !== 'function') return member;

			const isNeedDelay = methods.includes(prop);

			return (...args) => {
				if (!isNeedDelay) {
					return member.apply(target, args);
				}

				return Promise.resolve().then(async () => {
					const delay = getRandomInt(20);

					await new Promise((res) => setTimeout(res, delay));

					return member.apply(target, args);
				});
			};
		},
	});
};

module.exports = { addRandomDelaysForMethods };
