import { Component, type ReactNode } from 'react'
import { Button } from '../ui/Button.tsx'
import { MessageScreen } from '../ui/MessageScreen.tsx'
import { text } from '../text/text.ts'

interface Props {
  children: ReactNode
}

interface State {
  crashed: boolean
}

/** Shows a friendly message when anything below it throws while rendering. React logs the error. */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { crashed: false }

  static getDerivedStateFromError(): State {
    return { crashed: true }
  }

  override render() {
    if (!this.state.crashed) return this.props.children

    return (
      <MessageScreen title={text.crash.title}>
        <p>{text.crash.body}</p>
        <Button onClick={() => window.location.reload()}>{text.crash.reload}</Button>
      </MessageScreen>
    )
  }
}
