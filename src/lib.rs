#![no_std]

//! A three-person return mandate for a single booking account.
//! Each plan can only debit its own account and can never redirect a share.
//! Anyone can sponsor collection or payment. A merchant receipt is verified
//! separately by the client: the contract observes funds, not their origin.

use soroban_sdk::{
    contract, contracterror, contractimpl, contracttype, token, vec, Address, Env, Vec,
};

const MEMBERS: u32 = 3;
// Bounds keep received * deposit within i128, even at maximum Stellar balances.
const MAX_TOTAL: i128 = i64::MAX as i128;

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Plan {
    pub members: Vec<Address>,
    pub deposits: Vec<i128>,
    pub token: Address,
    pub expiry: u32,
    pub received: i128,
    pub paid: Vec<i128>,
    pub owed: Vec<i128>,
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    InvalidPlan = 1,
    AlreadyRegistered = 2,
    UnknownGroup = 3,
    Expired = 4,
    NothingToCollect = 5,
    InvalidIndex = 6,
    NothingToPay = 7,
    CapReached = 8,
}

fn load(env: &Env, group: &Address) -> Result<Plan, Error> {
    env.storage()
        .persistent()
        .get(group)
        .ok_or(Error::UnknownGroup)
}

fn save(env: &Env, group: &Address, plan: &Plan) {
    let records = env.storage().persistent();
    records.set(group, plan);
    let ttl = env.storage().max_ttl().min(1_200_000);
    records.extend_ttl(group, ttl / 2, ttl);
    env.storage().instance().extend_ttl(ttl / 2, ttl);
}

#[contract]
pub struct CrewReturn;

#[contractimpl]
impl CrewReturn {
    /// Write once. Approval is nested in the group's authorization tree.
    pub fn register(
        env: Env,
        group: Address,
        token: Address,
        members: Vec<Address>,
        deposits: Vec<i128>,
        expiry: u32,
    ) -> Result<(), Error> {
        group.require_auth();
        if env.storage().persistent().has(&group) {
            return Err(Error::AlreadyRegistered);
        }
        if members.len() != MEMBERS
            || deposits.len() != MEMBERS
            || group == env.current_contract_address()
            || group == token
            || expiry <= env.ledger().sequence()
        {
            return Err(Error::InvalidPlan);
        }
        let mut cap = 0;
        for i in 0..MEMBERS {
            let who = members.get_unchecked(i);
            let amount = deposits.get_unchecked(i);
            if who == group
                || who == token
                || who == env.current_contract_address()
                || amount <= 0
                || amount > MAX_TOTAL - cap
            {
                return Err(Error::InvalidPlan);
            }
            for j in 0..i {
                if who == members.get_unchecked(j) {
                    return Err(Error::InvalidPlan);
                }
            }
            cap += amount;
        }
        let paid = vec![&env, 0i128, 0, 0];
        let plan = Plan {
            members,
            deposits,
            token,
            expiry,
            received: 0,
            owed: paid.clone(),
            paid,
        };
        token::Client::new(&env, &plan.token).approve(
            &group,
            &env.current_contract_address(),
            &cap,
            &expiry,
        );
        save(&env, &group, &plan);
        Ok(())
    }

    /// Collect up to the remaining lifetime cap. Recompute on cumulative
    /// receipts so breaking a return into installments cannot change shares.
    /// Floor each share against the remaining amount and weight in agreed
    /// member order. The last member gets the remainder. This is monotone,
    /// conserves every base unit and is exact at the full deposit cap.
    pub fn sweep(env: Env, group: Address) -> Result<i128, Error> {
        let mut plan = load(&env, &group)?;
        if env.ledger().sequence() > plan.expiry {
            return Err(Error::Expired);
        }
        let total: i128 = plan.deposits.iter().sum();
        if plan.received == total {
            return Err(Error::CapReached);
        }
        let asset = token::Client::new(&env, &plan.token);
        let amount = asset.balance(&group).min(total - plan.received);
        if amount <= 0 {
            return Err(Error::NothingToCollect);
        }
        let here = env.current_contract_address();
        asset.transfer_from(&here, &group, &here, &amount);
        plan.received += amount;
        let mut remainder = plan.received;
        let mut weight = total;
        for i in 0..MEMBERS {
            let share = plan.deposits.get_unchecked(i);
            let entitled = remainder * share / weight;
            plan.owed.set(i, entitled - plan.paid.get_unchecked(i));
            remainder -= entitled;
            weight -= share;
        }
        save(&env, &group, &plan);
        Ok(amount)
    }

    /// Recipient is derived from the immutable plan. A blocked transfer
    /// rolls back only this operation. Collection expiry never blocks payouts.
    pub fn pay(env: Env, group: Address, index: u32) -> Result<i128, Error> {
        if index >= MEMBERS {
            return Err(Error::InvalidIndex);
        }
        let mut plan = load(&env, &group)?;
        let amount = plan.owed.get_unchecked(index);
        if amount == 0 {
            return Err(Error::NothingToPay);
        }
        plan.owed.set(index, 0);
        plan.paid
            .set(index, plan.paid.get_unchecked(index) + amount);
        save(&env, &group, &plan);
        token::Client::new(&env, &plan.token).transfer(
            &env.current_contract_address(),
            &plan.members.get_unchecked(index),
            &amount,
        );
        Ok(amount)
    }

    pub fn status(env: Env, group: Address) -> Result<Plan, Error> {
        load(&env, &group)
    }
}

#[cfg(test)]
mod test;
