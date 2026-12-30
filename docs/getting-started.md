# Getting started

You need three things:

| Tool | Version | Check it with |
|---|---|---|
| [Git](https://git-scm.com) | Any recent one | `git --version` |
| [Node.js](https://nodejs.org) | 26 or later | `node --version` |
| [pnpm](https://pnpm.io) | 12 | `pnpm --version` |

Install them for your system, and then [run Gazer](#run-gazer). No keys, accounts or settings files are needed.

## Windows

This uses Windows 10 or 11, in PowerShell or Windows Terminal.

```powershell
winget install --id Git.Git -e
winget install --id OpenJS.NodeJS -e
```

Close the terminal and open a new one, so that it finds them. Then:

```powershell
npm install --global pnpm@12
```

If PowerShell says that running scripts is disabled, run this once and try again:

```powershell
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

Everything also works in [WSL](https://learn.microsoft.com/windows/wsl/install), where the steps are those for Linux. Keep the files inside WSL, not under `/mnt/c`, or changes will not be noticed as you edit.

## macOS

With [Homebrew](https://brew.sh):

```sh
brew install git node
npm install --global pnpm@12
```

Without it, use the installer from [nodejs.org](https://nodejs.org). `git --version` offers to install Git if you do not have it.

## Linux

Install Git with your package manager, such as `sudo apt install git` on Debian and Ubuntu, `sudo dnf install git` on Fedora or `sudo pacman -S git` on Arch.

Most distributions have an older Node.js. [nvm](https://github.com/nvm-sh/nvm#installing-and-updating) gives you the right one. Install it from its page, open a new terminal, and then:

```sh
nvm install 26
npm install --global pnpm@12
```

## Run Gazer

The same on every system:

```sh
git clone https://github.com/adrianeyre/gazer.git
cd gazer
pnpm install
pnpm dev
```

Open http://localhost:5210. The page changes as you edit the code. Press Ctrl and C in the terminal to stop.

You need a browser with WebGL 2, which every current one has.

## Run the finished site

This is how it runs once it is built, with offline support and the security policy:

```sh
pnpm build
pnpm preview
```

Open http://localhost:5211.

The public site leaves out the airlines and routes of planes until they are free to use. To see that version, run `pnpm build:public` and `pnpm preview:public`, and open http://localhost:5212.

## Open it on a phone

A phone shares which way it points only over HTTPS, so use `pnpm dev:phone`. [CONTRIBUTING.md](../CONTRIBUTING.md#try-it-on-a-phone) has the steps.

## If something goes wrong

| What you see | What to do |
|---|---|
| `pnpm` is not found | Open a new terminal. If that does not help, run `npm install --global pnpm@12` again |
| An error about the engine or the version of Node.js | Run `node --version`. It must be 26 or later |
| Port 5210 is in use | Something else is using it. Stop that, or run `pnpm dev --port 5220` |
| A message that Gazer needs WebGL 2 | Turn on hardware acceleration in the browser's settings, and update the graphics driver. The list, the search and the cards still work |
| No planes | The source allows each network 100 requests a day, which is about 90 minutes. Press the line under the place to see what is left |
| No satellites | CelesTrak allows one download every 2 hours, and Gazer keeps to that after an error. Do not clear the site's data again and again, because that makes it forget |
| Old pages keep coming back from port 5211 or 5212 | The site works offline, so the browser keeps it. Choose "Update now" if it is offered, or close every tab with the site and open it again |
