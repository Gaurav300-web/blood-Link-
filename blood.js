const GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

// recipient group -> donor groups that can give to them
const DONORS_FOR = {
  'A+': ['A+', 'A-', 'O+', 'O-'],
  'A-': ['A-', 'O-'],
  'B+': ['B+', 'B-', 'O+', 'O-'],
  'B-': ['B-', 'O-'],
  'AB+': GROUPS,
  'AB-': ['A-', 'B-', 'AB-', 'O-'],
  'O+': ['O+', 'O-'],
  'O-': ['O-']
};

const WAIT_DAYS = 90; // minimum gap between whole-blood donations
const eligibleSince = () => new Date(Date.now() - WAIT_DAYS * 864e5);
const isEligible = (u) => u.isAvailable && (!u.lastDonation || u.lastDonation <= eligibleSince());

module.exports = { GROUPS, DONORS_FOR, isEligible, eligibleSince };
