// Between two real page loads the browser only does this when both pages ask for it.
const RULE = '@media (prefers-reduced-motion: no-preference) { @view-transition { navigation: auto } }'

/** On the last step of the login and on the pages behind it: the card travels from one to the other. */
export const CarryOn = () => <style>{RULE}</style>
