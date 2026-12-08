import { afterEach, describe, expect, it, vi } from 'vitest'
import { toRelayedWslHostEnvironmentId } from '../../../../../shared/remote-runtime/relay/relayed-wsl-host-id'
import { setRelayedWslHosts } from '../../../../../shared/remote-runtime/relay/relayed-wsl-hosts'
import type { RelayedWslHostView } from '../../../../../shared/remote-runtime/relay/relayed-wsl-host-view'
import {
  refreshRelayedWslHosts,
  relistRelayedWslHostAfterRefusal
} from './relayed-wsl-host-catalog'

const view: RelayedWslHostView = {
  environmentId: toRelayedWslHostEnvironmentId({
    pairedEnvironmentId: 'windows',
    hostEnvironmentId: 'wsl-ubuntu'
  }),
  pairedEnvironmentId: 'windows',
  pairedName: 'hostbox',
  label: 'Ubuntu',
  distro: 'Ubuntu',
  relay: 'ready'
}

afterEach(async () => {
  // The catalog is module state: a shared test worker's next file must start empty.
  vi.stubGlobal('window', { api: { runtimeEnvironments: { listRelayedWslHosts: async () => [] } } })
  await refreshRelayedWslHosts()
  vi.unstubAllGlobals()
  setRelayedWslHosts([])
})

describe('re-reading the host list after a relayed WSL host is refused', () => {
  it('re-reads once while the machine keeps listing its down host the same way, then re-arms', async () => {
    let hosts = [view]
    const list = vi.fn(async () => [{ pairedEnvironmentId: 'windows', hosts }])
    vi.stubGlobal('window', { api: { runtimeEnvironments: { listRelayedWslHosts: list } } })
    setRelayedWslHosts([view])
    const refuse = async () => {
      await relistRelayedWslHostAfterRefusal(view.environmentId)
    }
    await refuse()
    expect(list).toHaveBeenCalledTimes(1)
    // The machine still lists it as ready: later refusals don't read the list again.
    await refuse()
    await refuse()
    expect(list).toHaveBeenCalledTimes(1)
    // It lists the host stopped, then ready again: a new refusal reads once more.
    hosts = [{ ...view, stopped: true }]
    await refreshRelayedWslHosts()
    hosts = [view]
    await refreshRelayedWslHosts()
    await refuse()
    expect(list).toHaveBeenCalledTimes(4)
  })
})
