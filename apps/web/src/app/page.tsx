import Image from "next/image"
import Link from "next/link"
import {
  ArrowDownRight, ArrowUpRight, BookmarkSimple, FolderSimple, Hash, LinkSimple, ShareNetwork,
} from "@phosphor-icons/react/ssr"
import { CabinetBrand } from "@/components/cabinet-brand"
import { LibraryDemo, LandingMotion } from "./landing-demo"
import cabinetPhoto from "./landing-cabinet.webp"
import styles from "./landing.module.css"

function OpenCabinet() {
  return (
    <Link href="/cabinet" prefetch={false} className={styles.action}>
      Open Cabinet <ArrowUpRight aria-hidden="true" />
    </Link>
  )
}

export default function HomePage() {
  return (
    <div className={styles.page} data-landing>
      <header className={`${styles.frame} ${styles.header}`}>
        <Link href="/" aria-label="Cabinet home" className={styles.brand}>
          <CabinetBrand />
        </Link>
        <nav aria-label="Main navigation">
          <a href="#library" className={styles.desktopLink}>Library</a>
          <a href="#folders" className={styles.desktopLink}>Folders</a>
          <Link href="/login">Sign in</Link>
        </nav>
      </header>

      <main>
        <section className={`${styles.frame} ${styles.hero}`} aria-labelledby="landing-title">
          <h1 id="landing-title">
            <span className={styles.heroLine}>A place for{" "}
              <span className={styles.heroPhoto} aria-hidden="true">
                <Image src={cabinetPhoto} alt="" sizes="(max-width: 600px) 90vw, 34vw" preload />
              </span>
            </span>
            <span className={styles.heroLine}>what you keep.</span>
          </h1>
          <div className={styles.heroDetails}>
            <a href="#library" className={styles.jump}>Try the library <ArrowDownRight aria-hidden="true" /></a>
            <p>Cabinet is your personal library for links, notes, PDFs, and drawings. Save them together and find them again when you need them.</p>
            <OpenCabinet />
          </div>
        </section>

        <section id="library" className={styles.library} aria-labelledby="library-title">
          <div className={styles.frame}>
            <div className={styles.sectionLead}>
              <h2 id="library-title" data-landing-reveal>Find it again.</h2>
              <p data-landing-reveal>Search across formats in one place. Try “Kyoto” or “map” in this sample library.</p>
            </div>
            <div data-landing-reveal className={styles.showcase}>
              <LibraryDemo />
            </div>
          </div>
        </section>

        <section id="folders" className={`${styles.frame} ${styles.features}`} aria-labelledby="folders-title">
          <div className={styles.featureRow}>
            <div className={styles.featureCopy}>
              <h2 id="folders-title" data-landing-reveal>File it your way.</h2>
              <p data-landing-reveal>Give a project a folder, split it into subfolders, and use tags to find related items across your library.</p>
            </div>
            <div className={`${styles.featureImage} ${styles.organization}`} data-landing-reveal data-ui>
              <div className={styles.fragmentTitle}><FolderSimple aria-hidden="true" /> My folders</div>
              <ul className={styles.folderTree}>
                <li>
                  <span><FolderSimple weight="fill" aria-hidden="true" /> Japan trip</span>
                  <ul>
                    <li><FolderSimple aria-hidden="true" /> Kyoto</li>
                    <li><FolderSimple aria-hidden="true" /> Tokyo</li>
                  </ul>
                </li>
              </ul>
              <div className={styles.fragmentTags}>
                <span><Hash aria-hidden="true" /> travel</span>
                <span><Hash aria-hidden="true" /> architecture</span>
              </div>
            </div>
          </div>
          <div className={styles.featureRow}>
            <div className={styles.featureCopy}>
              <h2 data-landing-reveal>Pass a folder on.</h2>
              <p data-landing-reveal>Share a read-only link to a folder so someone else can browse the collection you put together.</p>
            </div>
            <div className={`${styles.featureImage} ${styles.sharing}`} data-landing-reveal data-ui>
              <div className={styles.shareSheet}>
                <div className={styles.fragmentTitle}><ShareNetwork aria-hidden="true" /> Share folder</div>
                <div className={styles.shareFolder}><FolderSimple aria-hidden="true" /> Kyoto</div>
                <div className={styles.shareAccess}>
                  <div><LinkSimple aria-hidden="true" /><span>Anyone with the link</span></div>
                  <span>Can view</span>
                </div>
                <div className={styles.shareItem}><BookmarkSimple aria-hidden="true" /> A walk along the Kamo River</div>
              </div>
            </div>
          </div>
        </section>

        <section className={styles.close} aria-labelledby="close-title">
          <div className={`${styles.frame} ${styles.closeInner}`}>
            <h2 id="close-title" data-landing-reveal>Start with one thing.</h2>
            <div>
              <p data-landing-reveal>Save something you want to come back to.</p>
              <div data-landing-reveal><OpenCabinet /></div>
            </div>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={`${styles.frame} ${styles.footerLinks}`}>
          <Link href="/" className={`${styles.brand} ${styles.footerHome}`} aria-label="Cabinet home">
            <CabinetBrand iconOnly />
          </Link>
          <nav aria-label="Footer navigation">
            <a href="#library">Library</a>
            <Link href="/login">Sign in</Link>
          </nav>
        </div>
        <div className={`${styles.frame} ${styles.footerWordmark}`} aria-hidden="true">Cabinet</div>
      </footer>
      <LandingMotion />
    </div>
  )
}
