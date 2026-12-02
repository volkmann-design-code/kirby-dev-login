/**
 * A button per account on the Panel's login (`index.php`); with the
 * `collapse` option, the accounts come first and Kirby's form opens from
 * a button.
 *
 * - Kirby 5 (Vue 2, which it exposes as `window.Vue`): the login form
 *   plugin (`login`), rendered in place of Kirby's form. It renders
 *   Kirby's form unchanged and the accounts below it. Render functions
 *   instead of a template, so it works without the Panel's Vue template
 *   compiler (`panel.vue.compiler: false`); a broken login form would
 *   lock you out.
 * - Kirby 6 (Vue 3) has no login form plugin; its login view shows the
 *   form, then the other login methods (`k-login-methods`). This plugin
 *   extends that component: Kirby's own, then the accounts. Kirby 6
 *   always ships Vue's template compiler.
 */

// the accounts and their labels, the same on both
const accounts = {
	data: () => ({ users: [], collapse: false, open: false }),
	async created() {
		try {
			({ users: this.users, collapse: this.collapse } = await this.$panel.api.get("dev-login"));
		} catch {
			// off (404): only Kirby's login
		}
	},
	computed: {
		// with descriptions (option `description`): a card per account,
		// laid out like Kirby's cardlets; else a button each
		cards() {
			return this.users.some((user) => "description" in user);
		},
	},
	methods: {
		label(user) {
			return user.name === user.role ? user.name : `${user.name} (${user.role})`;
		},
	},
};

const kirby5 = window.Vue?.version?.startsWith("2.") === true;

if (kirby5) {
	panel.plugin("volkmann-design-code/dev-login", {
		login: {
			mixins: [accounts],
			// what the login view passes to Kirby's form
			props: {
				methods: { type: Array, default: () => [] },
				value: { type: Object, default: () => ({}) },
			},
			methods: {
				async login(email) {
					try {
						await this.$api.post("dev-login", { email });
						// what Kirby's form does after a login
						await this.$reload({ globals: ["$system", "$translation"] });
					} catch (error) {
						this.$emit("error", error);
					}
				},
			},
			render(h) {
				const form = h("k-login-form", {
					props: { methods: this.methods, value: this.value },
					on: this.$listeners,
				});

				if (this.users.length === 0) {
					return form;
				}

				const accounts = this.users.map((user) =>
					this.cards
						? h(
								"div",
								{
									class: "dev-login-card",
									attrs: { role: "button", tabindex: 0, title: user.email },
									on: {
										click: () => this.login(user.email),
										keydown: (event) => {
											if (event.key === "Enter" || event.key === " ") {
												event.preventDefault();
												this.login(user.email);
											}
										},
									},
								},
								[
									h("k-item", {
										props: {
											image: { icon: "user", back: "var(--panel-color-back)", color: "gray" },
											info: user.description,
											layout: "cardlets",
											text: this.label(user),
										},
									}),
								],
							)
						: h("k-button", {
								props: {
									icon: "user",
									size: "sm",
									text: this.label(user),
									title: user.email,
									variant: "filled",
								},
								on: { click: () => this.login(user.email) },
							}),
				);

				const nav = h(
					"nav",
					{ class: "dev-login", attrs: { "aria-labelledby": "dev-login-label", "data-collapse": this.collapse } },
					[
						h(
							"h2",
							{ class: "dev-login-label", attrs: { id: "dev-login-label" } },
							this.$t("volkmann-design-code.dev-login.label"),
						),
						this.cards
							? h("div", { class: "k-items dev-login-cards", attrs: { "data-layout": "cardlets" } }, accounts)
							: h("div", { class: "dev-login-buttons" }, accounts),
					],
				);

				if (this.collapse !== true) {
					return h("div", [form, nav]);
				}

				// Kirby's form behind a button, below the accounts
				return h("div", [
					nav,
					h("div", { class: "dev-login-form" }, [
						this.open
							? form
							: h("k-button", {
									props: {
										icon: "email",
										size: "sm",
										text: this.$t("volkmann-design-code.dev-login.form"),
										variant: "filled",
									},
									on: { click: () => (this.open = true) },
								}),
					]),
				]);
			},
		},
	});
} else {
	panel.plugin("volkmann-design-code/dev-login", {
		components: {
			"k-login-methods": {
				extends: "k-login-methods",
				mixins: [accounts],
				methods: {
					async login(email) {
						try {
							await this.$panel.api.post("dev-login", { email });
							// the login view's own route sends you on, as after
							// Kirby's form
							await this.$panel.reload({ globals: ["system", "translation"] });
						} catch (error) {
							this.$panel.notification.error(error);
						}
					},
				},
				// `$options.extends`: Kirby's component; with `collapse`, its
				// form waits behind a button (`index.css`) until `open`
				template: `
					<component :is="$options.extends" :methods="methods" @change="$emit('change', $event)" />
					<nav
						v-if="users.length > 0"
						class="dev-login"
						aria-labelledby="dev-login-label"
						:data-collapse="collapse"
						:data-open="open"
					>
						<h2 id="dev-login-label" class="dev-login-label">
							{{ $t("volkmann-design-code.dev-login.label") }}
						</h2>
						<div v-if="cards" class="k-items dev-login-cards" data-layout="cardlets">
							<div
								v-for="user in users"
								:key="user.email"
								class="dev-login-card"
								role="button"
								tabindex="0"
								:title="user.email"
								@click="login(user.email)"
								@keydown.enter.space.prevent="login(user.email)"
							>
								<k-item
									:image="{ icon: 'user', back: 'var(--panel-color-back)', color: 'gray' }"
									:info="user.description"
									layout="cardlets"
									:text="label(user)"
								/>
							</div>
						</div>
						<div v-else class="dev-login-buttons">
							<k-button
								v-for="user in users"
								:key="user.email"
								icon="user"
								size="sm"
								:text="label(user)"
								:title="user.email"
								variant="filled"
								@click="login(user.email)"
							/>
						</div>
						<div v-if="collapse && !open" class="dev-login-form">
							<k-button
								icon="email"
								size="sm"
								:text="$t('volkmann-design-code.dev-login.form')"
								variant="filled"
								@click="open = true"
							/>
						</div>
					</nav>
				`,
			},
		},
	});
}
