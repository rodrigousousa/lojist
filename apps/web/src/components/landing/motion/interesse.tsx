'use client';

import { useRef, useState, type FormEvent } from 'react';
import { CONTACT } from '../landing-content';
import { Pilula } from './ui';

/** Formulário de interesse. Abre o WhatsApp comercial quando configurado; nada é armazenado na página. */
export function Interesse() {
  const [loja, setLoja] = useState('');
  const [fone, setFone] = useState('');
  const [erros, setErros] = useState<{ loja?: string; fone?: string }>({});
  const [enviado, setEnviado] = useState(false);
  const confirma = useRef<HTMLParagraphElement>(null);
  const campos = useRef<Record<string, HTMLDivElement | null>>({});

  function tremer(nome: string) {
    const el = campos.current[nome];
    if (!el) return;
    el.classList.remove('treme');
    void el.offsetWidth;
    el.classList.add('treme');
  }

  function enviar(e: FormEvent) {
    e.preventDefault();
    const digitos = fone.replace(/\D/g, '');
    const novo: typeof erros = {};
    if (loja.trim().length < 2) novo.loja = 'Diga o nome da sua loja.';
    if (!digitos) novo.fone = 'Precisamos do seu WhatsApp.';
    else if (digitos.length < 10) novo.fone = 'Esse número parece incompleto.';
    setErros(novo);
    Object.keys(novo).forEach(tremer);
    if (Object.keys(novo).length) return;
    if (CONTACT.whatsapp) {
      const texto = `Olá! Sou da ${loja.trim()} e quero conhecer o Lojist. Meu WhatsApp: ${fone}`;
      window.open(`https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent(texto)}`, '_blank', 'noopener');
    }
    setEnviado(true);
    requestAnimationFrame(() => confirma.current?.focus());
  }

  if (enviado) {
    return (
      <p className="lj-confirma" ref={confirma} tabIndex={-1} role="status">
        <span className="lj-ponto aceso" />
        {CONTACT.whatsapp ? (
          <span>Abrimos o WhatsApp para você falar com a gente, <strong>{loja.trim()}</strong>.</span>
        ) : (
          <span>Obrigado, <strong>{loja.trim()}</strong>. O canal comercial está sendo configurado <span className="lj-preencher">contato a preencher</span>.</span>
        )}
      </p>
    );
  }

  return (
    <form className="lj-form sobe" data-revelar onSubmit={enviar} noValidate>
      <div className={`lj-campo${erros.loja ? ' erro' : ''}`} ref={(el) => { campos.current.loja = el; }}>
        <label htmlFor="lj-loja">Nome da loja</label>
        <input id="lj-loja" value={loja} onChange={(e) => setLoja(e.target.value)} placeholder="Silva Veículos" autoComplete="organization" aria-invalid={!!erros.loja} />
        {erros.loja && <span className="lj-campo__erro" role="alert">{erros.loja}</span>}
      </div>
      <div className={`lj-campo${erros.fone ? ' erro' : ''}`} ref={(el) => { campos.current.fone = el; }}>
        <label htmlFor="lj-fone">WhatsApp</label>
        <input id="lj-fone" value={fone} onChange={(e) => setFone(e.target.value)} placeholder="(11) 99999-9999" inputMode="tel" autoComplete="tel" aria-invalid={!!erros.fone} />
        {erros.fone && <span className="lj-campo__erro" role="alert">{erros.fone}</span>}
      </div>
      <Pilula tipo="submit">Quero conhecer</Pilula>
    </form>
  );
}
