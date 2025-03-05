const packages = [
    {
      "name": "start",
      "description": "Perfect for individuals looking to explore our tools.",
      "price": 0,
      "tenure": "monthly",
      "features": [
        "1 Google Ads Account",
        "Max. 15 Placements (Month)",
        "Placement Categorisation",
        "Placement Score",
        "Automated Exclusions"
      ],
      "price_id": "price_REDACTED",
      "product_id": "prod_REDACTED"
    },
    {
      "name": "start",
      "description": "Perfect for individuals looking to explore our tools.",
      "price": 0,
      "tenure": "yearly",
      "features": [
        "1 Google Ads Account",
        "Max. 15 Placements (Month)",
        "Placement Categorisation",
        "Placement Score",
        "Automated Exclusions"
      ],
      "price_id": "price_start_yearly",
      "product_id": "price_REDACTED"
    },
    {
      "name": "pro",
      "description": "Ideal for small businesses or freelancers looking for more features.",
      "price": 49,
      "tenure": "monthly",
      "features": [
        "1 Google Ads Account",
        "Unlimited Placements",
        "Placement Categorisation",
        "Placement Score",
        "Automated Exclusions"
      ],
      "price_id": "price_REDACTED",
      "product_id": "prod_REDACTED"
    },
    {
      "name": "pro",
      "description": "Ideal for small businesses or freelancers looking for more features.",
      "price": 499,
      "tenure": "yearly",
      "features": [
        "1 Google Ads Account",
        "Unlimited Placements",
        "Placement Categorisation",
        "Placement Score",
        "Automated Exclusions"
      ],
      "price_id": "price_REDACTED",
      "product_id": "prod_REDACTED"
    },
    {
      "name": "elite",
      "description": "For Agencies managing multiple Google Ads Accounts.",
      "price": 99,
      "tenure": "monthly",
      "features": [
        "Unlimited Accounts",
        "Unlimited Placements",
        "Placement Categorisation",
        "Placement Score",
        "Automated Exclusions"
      ],
      "price_id": "price_REDACTED",
      "product_id": "prod_REDACTED"
    },
    {
      "name": "elite",
      "description": "For Agencies managing multiple Google Ads Accounts.",
      "price": 999,
      "tenure": "yearly",
      "features": [
        "Unlimited Accounts",
        "Unlimited Placements",
        "Placement Categorisation",
        "Placement Score",
        "Automated Exclusions"
      ],
      "price_id": "price_REDACTED",
      "product_id": "prod_REDACTED"
    }
  ];
  
  const userModel = require('../models/user.model');
  const stripeCustomerModel = require('../models/customer.model');
  
  
  require('dotenv').config();
  const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
  const CONSTANTS = require('../config');
  const createCheckoutSession = async(req , res){
  
    const {pricedId} = req.body;

    try{
    const selectedPackage=  pacakages.find(p=>p.price_id===priceId)
     if(!selectedPackages){
  return res.status("400").json({
    data: null,
    message : "invalid price id",
    error:  "invalid price id"
  })

     }

    const user= await userModel.findById(req.user._id);
    if(!user){
     return res.status("404").json({

        message: "user not found";
     })
    }
     let stripeCustomer= await stripeCustomerModel.findOne({userId: user._id}) 
    if(!stripeCustomer){
      const customer= await stripe.customers.create({
        email: user.email,
        name: `${user.firstName} ${user.lastName}`
      })
     
    }

    stripeCustomer= await stripeCustomerModel.create({
customerId: customer.id,
customerData: customer,
userId: user._id

    })   
    
    user.customerId.push(stripeCustomer._id)
    await user.save()
    


    }



  }