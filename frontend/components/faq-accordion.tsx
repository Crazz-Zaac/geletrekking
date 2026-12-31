/**
 * Plain FAQ rows (native <details>): every answer is in the HTML, so search
 * engines read them, and they open without JavaScript.
 */
export function FAQAccordion({ faqs }: { faqs: { question: string; answer: string }[] }) {
  return (
    <div className="border-t border-brand-line">
      {faqs.map((faq) => (
        <details key={faq.question} className="group border-b border-brand-line">
          <summary className="relative flex min-h-12 cursor-pointer list-none items-center py-3 pr-8 font-medium text-brand-navy [&::-webkit-details-marker]:hidden">
            {faq.question}
            <span aria-hidden="true" className="absolute right-1 top-1/2 -translate-y-1/2 font-mono text-xl text-brand-ink-3 transition-transform group-open:rotate-45">+</span>
          </summary>
          <p className="max-w-[64ch] pb-5 text-brand-ink-2">{faq.answer}</p>
        </details>
      ))}
    </div>
  )
}
