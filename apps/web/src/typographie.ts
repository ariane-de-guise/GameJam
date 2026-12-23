import { options } from 'preact';

const INSECABLE = '\u00a0';

export function insecables(texte: string): string {
    return texte
        .replace(/ ([?!:;»])/g, `${INSECABLE}$1`)
        .replace(/« /g, `«${INSECABLE}`)
        .replace(/(\d) (?=(?:s|pts?|km|\$)(?:[\s.,)]|$))/g, `$1${INSECABLE}`)
        .replace(/^ (?=(?:s|pts?|km|\$)(?:[\s.,)·]|$))/, INSECABLE);
}

function soigner(enfant: unknown): unknown {
    return typeof enfant === 'string' ? insecables(enfant) : enfant;
}

export function soignerLesTextes(): void {
    const precedent = options.vnode;
    options.vnode = (noeud) => {
        if (typeof noeud.type === 'string') {
            const proprietes = noeud.props as { children?: unknown };
            const { children } = proprietes;
            proprietes.children = Array.isArray(children)
                ? children.map(soigner)
                : soigner(children);
        }
        precedent?.(noeud);
    };
}

export function finir(texte: string): string {
    return /[.?!…]$/.test(texte) ? texte : `${texte}.`;
}

export function compter(nombre: number, mot: string): string {
    return `${String(nombre)} ${mot}${nombre > 1 ? 's' : ''}`;
}
