use super::*;
use soroban_sdk::testutils::{Address as _, EnvTestConfig, IssuerFlags, Ledger as _};

struct Case {
    env: Env,
    group: Address,
    members: Vec<Address>,
    token: Address,
    contract: Address,
}

impl Case {
    fn new() -> Self {
        let env = Env::new_with_config(EnvTestConfig {
            capture_snapshot_at_drop: false,
        });
        env.mock_all_auths();
        env.ledger().set_sequence_number(100);
        let group = Address::generate(&env);
        let members = vec![
            &env,
            Address::generate(&env),
            Address::generate(&env),
            Address::generate(&env),
        ];
        let sac = env.register_stellar_asset_contract_v2(Address::generate(&env));
        sac.issuer().set_flag(IssuerFlags::RevocableFlag);
        let token = sac.address();
        let contract = env.register(CrewReturn, ());
        Self {
            env,
            group,
            members,
            token,
            contract,
        }
    }

    fn client(&self) -> CrewReturnClient<'_> {
        CrewReturnClient::new(&self.env, &self.contract)
    }

    fn asset(&self) -> token::Client<'_> {
        token::Client::new(&self.env, &self.token)
    }

    fn deposit(&self, amount: i128) {
        token::StellarAssetClient::new(&self.env, &self.token).mint(&self.group, &amount);
    }

    fn setup(&self) {
        self.client().register(
            &self.group,
            &self.token,
            &self.members,
            &vec![&self.env, 5, 10, 15],
            &1000,
        );
    }

    fn assert_balances(&self, expected: [i128; 3]) {
        for i in 0..3 {
            assert_eq!(
                self.asset().balance(&self.members.get_unchecked(i)),
                expected[i as usize]
            );
        }
    }
}

#[test]
fn deposit_shares_survive_organizer_absence() {
    let c = Case::new();
    c.setup();
    assert_eq!(c.asset().allowance(&c.group, &c.contract), 30);
    let api = c.client();
    c.deposit(24);
    c.env.mock_auths(&[]);
    assert_eq!(api.sweep(&c.group), 24);
    assert_eq!(api.status(&c.group).owed, vec![&c.env, 4, 8, 12]);
    assert_eq!(api.pay(&c.group, &2), 12);
    assert_eq!(api.pay(&c.group, &0), 4);
    assert_eq!(api.pay(&c.group, &1), 8);
    c.assert_balances([4, 8, 12]);
    assert_eq!(c.asset().balance(&c.contract), 0);
    assert_eq!(api.try_sweep(&c.group), Err(Ok(Error::NothingToCollect)));
    assert_eq!(api.try_pay(&c.group, &0), Err(Ok(Error::NothingToPay)));
}

#[test]
fn only_group_may_register() {
    let c = Case::new();
    c.env.mock_auths(&[]);
    assert!(c
        .client()
        .try_register(
            &c.group,
            &c.token,
            &c.members,
            &vec![&c.env, 5, 10, 15],
            &1000
        )
        .is_err());
    assert_eq!(c.asset().allowance(&c.group, &c.contract), 0);
}

#[test]
fn fixed_recipients_and_terms() {
    let c = Case::new();
    c.setup();
    let api = c.client();
    let mut changed = c.members.clone();
    changed.set(0, Address::generate(&c.env));
    assert_eq!(
        api.try_register(
            &c.group,
            &c.token,
            &changed,
            &vec![&c.env, 5, 10, 15],
            &1000
        ),
        Err(Ok(Error::AlreadyRegistered))
    );
    assert_eq!(api.status(&c.group).members, c.members);
    assert_eq!(api.try_pay(&c.group, &3), Err(Ok(Error::InvalidIndex)));
    assert_eq!(
        api.try_status(&Address::generate(&c.env)),
        Err(Ok(Error::UnknownGroup))
    );
}

#[test]
fn invalid_terms_rejected_before_approval() {
    let c = Case::new();
    let api = c.client();
    for deposits in [
        vec![&c.env, 5, 0, 15],
        vec![&c.env, 5, -1, 15],
        vec![&c.env, 1, 2],
        vec![&c.env, 1, 2, MAX_TOTAL],
    ] {
        assert_eq!(
            api.try_register(&c.group, &c.token, &c.members, &deposits, &1000),
            Err(Ok(Error::InvalidPlan))
        );
    }
    for wrong in [
        c.group.clone(),
        c.members.get_unchecked(1),
        c.contract.clone(),
    ] {
        let mut bad = c.members.clone();
        bad.set(0, wrong);
        assert_eq!(
            api.try_register(&c.group, &c.token, &bad, &vec![&c.env, 1, 2, 3], &1000),
            Err(Ok(Error::InvalidPlan))
        );
    }
    assert_eq!(
        api.try_register(&c.group, &c.token, &c.members, &vec![&c.env, 1, 2, 3], &100),
        Err(Ok(Error::InvalidPlan))
    );
    assert_eq!(c.asset().allowance(&c.group, &c.contract), 0);
}

#[test]
fn installments_and_independent_claims() {
    let c = Case::new();
    c.setup();
    let api = c.client();
    c.deposit(9);
    api.sweep(&c.group);
    api.pay(&c.group, &1);
    c.deposit(15);
    api.sweep(&c.group);
    for i in 0..3 {
        api.pay(&c.group, &i);
    }
    assert_eq!(api.status(&c.group).received, 24);
    c.assert_balances([4, 8, 12]);
    assert_eq!(c.asset().balance(&c.contract), 0);
}

#[test]
fn excess_stays_in_booking_account() {
    let c = Case::new();
    c.setup();
    let api = c.client();
    c.deposit(50);
    assert_eq!(api.sweep(&c.group), 30);
    assert_eq!(api.try_sweep(&c.group), Err(Ok(Error::CapReached)));
    for i in 0..3 {
        api.pay(&c.group, &i);
    }
    c.assert_balances([5, 10, 15]);
    assert_eq!(c.asset().balance(&c.group), 20);
    assert_eq!(c.asset().allowance(&c.group, &c.contract), 0);
}

#[test]
fn expiry_inclusive_and_collected_shares_outlive_approval() {
    let c = Case::new();
    c.setup();
    let api = c.client();
    c.env.ledger().set_sequence_number(1000);
    c.deposit(24);
    api.sweep(&c.group);
    c.env.ledger().set_sequence_number(1001);
    c.deposit(6);
    assert_eq!(api.try_sweep(&c.group), Err(Ok(Error::Expired)));
    for i in 0..3 {
        api.pay(&c.group, &i);
    }
    c.assert_balances([4, 8, 12]);
    assert_eq!(c.asset().balance(&c.group), 6);
}

#[test]
fn every_base_unit_distributed_across_three_unaligned_receipts() {
    let c = Case::new();
    c.setup();
    let api = c.client();
    let mut received = 0;
    for amount in [1, 16, 13] {
        c.deposit(amount);
        received += amount;
        api.sweep(&c.group);
        let state = api.status(&c.group);
        for i in 0..3 {
            if state.owed.get_unchecked(i) > 0 {
                api.pay(&c.group, &i);
            }
        }
        assert_eq!(c.asset().balance(&c.contract), 0);
        assert_eq!(api.status(&c.group).paid.iter().sum::<i128>(), received);
    }
    c.assert_balances([5, 10, 15]);
}

#[test]
fn recipient_can_retry_without_blocking_their_crewmates() {
    let c = Case::new();
    c.setup();
    let api = c.client();
    c.deposit(24);
    api.sweep(&c.group);
    let admin = token::StellarAssetClient::new(&c.env, &c.token);
    let first = c.members.get_unchecked(0);
    admin.set_authorized(&first, &false);
    assert!(api.try_pay(&c.group, &0).is_err());
    api.pay(&c.group, &1);
    api.pay(&c.group, &2);
    assert_eq!(api.status(&c.group).owed, vec![&c.env, 4, 0, 0]);
    assert_eq!(c.asset().balance(&c.contract), 4);
    admin.set_authorized(&first, &true);
    api.pay(&c.group, &0);
    c.assert_balances([4, 8, 12]);
    assert_eq!(c.asset().balance(&c.contract), 0);
}

#[test]
fn one_groups_unclaimed_funds_cannot_be_paid_to_another_group() {
    let c = Case::new();
    c.setup();
    let api = c.client();
    c.deposit(24);
    api.sweep(&c.group);
    let second = Address::generate(&c.env);
    let strangers = vec![
        &c.env,
        Address::generate(&c.env),
        Address::generate(&c.env),
        Address::generate(&c.env),
    ];
    api.register(&second, &c.token, &strangers, &vec![&c.env, 1, 2, 3], &200);
    assert_eq!(api.try_sweep(&second), Err(Ok(Error::NothingToCollect)));
    assert_eq!(api.try_pay(&second, &0), Err(Ok(Error::NothingToPay)));
    token::StellarAssetClient::new(&c.env, &c.token).mint(&second, &6);
    api.sweep(&second);
    for i in 0..3 {
        api.pay(&second, &i);
    }
    assert_eq!(c.asset().balance(&c.contract), 24);
    assert_eq!(api.status(&c.group).owed, vec![&c.env, 4, 8, 12]);
    c.assert_balances([0, 0, 0]);
}
