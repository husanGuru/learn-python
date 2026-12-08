import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'

export function Md({ children, className }: { children: string; className?: string }) {
  return (
    <div className={className ?? 'prose'}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }) => (
            <a href={href} target={href?.startsWith('http') ? '_blank' : undefined} rel="noreferrer">
              {children}
            </a>
          ),
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  )
}
