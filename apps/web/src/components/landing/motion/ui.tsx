import Link from 'next/link';

const SetaSvg = () => (
  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M4 10h12M11 5l5 5-5 5" />
  </svg>
);

/** Botão pílula: o rótulo rola no hover. */
export function Pilula({ href, children, contorno, onClick, tipo }: { href?: string; children: string; contorno?: boolean; onClick?: () => void; tipo?: 'submit' | 'button' }) {
  const conteudo = (
    <span className="rotulo">
      <span>{children}</span>
      <span aria-hidden>{children}</span>
    </span>
  );
  const cls = `lj-pilula${contorno ? ' lj-pilula--contorno' : ''}`;
  if (href) return href.startsWith('/') ? <Link href={href} className={cls}>{conteudo}</Link> : <a href={href} className={cls}>{conteudo}</a>;
  return <button type={tipo ?? 'button'} className={cls} onClick={onClick}>{conteudo}</button>;
}

/** Botão redondo da seta: a seta sai pela direita e a cópia entra pela esquerda. */
export function Seta({ href, rotulo, tipo, grande }: { href?: string; rotulo: string; tipo?: 'submit' | 'button'; grande?: boolean }) {
  const style = grande ? { width: 'clamp(46px, 4vw, 60px)', height: 'clamp(46px, 4vw, 60px)' } : undefined;
  const inner = (<><SetaSvg /><SetaSvg /></>);
  if (href) return <a href={href} className="lj-seta" aria-label={rotulo} style={style}>{inner}</a>;
  return <button type={tipo ?? 'button'} className="lj-seta" aria-label={rotulo} style={style}>{inner}</button>;
}

/** Título com linhas mascaradas (entram uma vez). */
export function Titulo({ linhas, nivel = 2, className }: { linhas: readonly string[]; nivel?: 1 | 2; className?: string }) {
  const Tag = nivel === 1 ? 'h1' : 'h2';
  return (
    <Tag className={`${nivel === 1 ? 'lj-h1' : 'lj-h2'} ${className ?? ''}`} data-revelar>
      {linhas.map((l, i) => (
        <span key={i} className="linha" style={{ ['--i' as string]: i }}>
          <span>{l}</span>
        </span>
      ))}
    </Tag>
  );
}
