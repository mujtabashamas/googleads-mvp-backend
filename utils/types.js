const getUserResponseModal = (user) => {
  return {
    id: user._id,
    username: user.username,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    phone: user.phone,
    image: user.image,
    address: user.address,
    zipcode: user.zipcode,
    city: user.city,
    country: user.country,
    isSubscribed: user.isSubscribed,
    package: user.package,
    isPaymentMethodAdded: user.isPaymentMethodAdded,
    subscriptionId: user.subscriptionId || null,
    customerId: user.customerId || null,
    googleAccountIds: user.googleAccountIds || [],
    lastLogin: user.lastLogin || null,
    isBlocked: user.isBlocked || false,
    isAdmin: user.isAdmin || false
  }
}

module.exports = {
  getUserResponseModal
} 