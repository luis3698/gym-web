import { useEffect, useRef } from 'react';

// Hay modales anidados (recorte de imagen dentro de un formulario, confirmación de
// borrado dentro de la ficha de un cliente…). Esta pila garantiza que Escape cierre
// solo el modal de más arriba y no todos a la vez.
const modalStack = [];

export default function Modal({ title, onClose, children, width = 'max-w-lg' }) {
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Cerrar con Escape y bloquear el desplazamiento del fondo mientras el modal está
  // abierto: sin esto, la rueda del ratón movía la página de atrás y la única forma de
  // cerrar era el ratón.
  useEffect(() => {
    const token = {};
    modalStack.push(token);

    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (modalStack[modalStack.length - 1] !== token) return;
      e.stopPropagation();
      onCloseRef.current();
    };
    document.addEventListener('keydown', onKeyDown);

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      const index = modalStack.indexOf(token);
      if (index !== -1) modalStack.splice(index, 1);
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  // El foco pasa al panel al abrir, para que el lector de pantalla y el tabulador
  // empiecen dentro del diálogo y no en la página de atrás.
  useEffect(() => {
    panelRef.current?.focus();
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`w-full ${width} max-h-[90vh] overflow-y-auto rounded-xl bg-white shadow-xl outline-none`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b px-5 py-3">
          <h2 className="text-lg font-semibold text-slate-800">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Cerrar"
          >
            ✕
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
